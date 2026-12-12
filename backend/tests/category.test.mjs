// Integration tests: structured address, fixed technician skill, strict category matching, address privacy, migration.
//   TEST_MONGO_URI=mongodb://127.0.0.1:27017/ustaadbid_test npm test   (use a disposable database)
process.env.TEST_DB_SUFFIX = '_cat';
const {
  test,
  assert,
  M,
  Client,
  CUSTOMER_DOCS,
  TECH_DOCS,
  PASSWORD,
  email,
  ADDRESS,
  registerAndSignIn,
  legacyUser,
  TERMS,
  lastCode,
  resetOtpThrottle,
} = await import('./helpers.mjs');
const { CATEGORIES, CATEGORY_SLUGS } = await import('../src/config/categories.js');
const { runMigrations } = await import('../src/services/migrate.js');

const SLUGS = CATEGORY_SLUGS;
const firstSub = (cat) => Object.keys(CATEGORIES[cat].subtypes)[0];
const when = () => new Date(Date.now() + 86400000).toISOString();
const W = { techs: {} };
const approve = (id) => M.User.updateOne({ _id: id }, { $set: { verification: 'approved' } });
const jobIds = (r) => r.body.items.map((x) => x._id);

test('exactly six fixed categories with the required subtypes', () => {
  assert.deepEqual(SLUGS, [
    'ac_repair',
    'electrical_work',
    'plumbing',
    'refrigerator_repair',
    'washing_machine_repair',
    'general_appliance_repair',
  ]);
  assert.equal(Object.keys(CATEGORIES.ac_repair.subtypes).length, 4);
  assert.equal(Object.keys(CATEGORIES.refrigerator_repair.subtypes).length, 3);
});

test('registration: structured address is required and validated on the backend', async () => {
  const c = new Client();
  const base = {
    name: 'Addr Test',
    password: PASSWORD,
    role: 'customer',
    acceptedDocuments: CUSTOMER_DOCS,
  };
  const post = (address, extra = {}) =>
    c.post('/auth/register', { ...base, email: email('addr'), address, ...extra });
  assert.equal(
    (await c.post('/auth/register', { ...base, email: email('addr') })).status,
    400,
    'no address at all'
  );
  for (const field of [
    'country',
    'province',
    'city',
    'area',
    'street',
    'houseNumber',
    'landmark',
  ]) {
    const a = { ...ADDRESS };
    delete a[field];
    assert.equal((await post(a)).status, 400, `missing ${field}`);
    assert.equal((await post({ ...ADDRESS, [field]: '  ' })).status, 400, `blank ${field}`);
  }
  assert.equal((await post({ ...ADDRESS, postalCode: '<script>' })).status, 400, 'bad postal code');
  assert.equal((await post({ ...ADDRESS, extra: 'x' })).status, 400, 'unknown address field');
  const noPostal = { ...ADDRESS };
  delete noPostal.postalCode;
  await resetOtpThrottle();
  assert.equal((await post(noPostal)).status, 202, 'postal code is optional');
});

test('registration: technician must choose exactly ONE valid fixed skill; customers cannot', async () => {
  const c = new Client();
  const base = {
    name: 'Skill Test',
    password: PASSWORD,
    role: 'technician',
    acceptedDocuments: TECH_DOCS,
    address: ADDRESS,
  };
  const post = (extra) => c.post('/auth/register', { ...base, email: email('skill'), ...extra });
  assert.equal((await post({})).status, 400, 'no skill');
  assert.equal(
    (await post({ primarySkill: ['plumbing', 'ac_repair'] })).status,
    400,
    'multiple skills'
  );
  assert.equal((await post({ primarySkill: 'Plumbing' })).status, 400, 'free-text / legacy name');
  assert.equal((await post({ primarySkill: 'carpentry' })).status, 400, 'unknown slug');
  assert.equal(
    (
      await c.post('/auth/register', {
        ...base,
        role: 'customer',
        acceptedDocuments: CUSTOMER_DOCS,
        email: email('skill'),
        primarySkill: 'plumbing',
      })
    ).status,
    400,
    'customer with a skill'
  );
  await resetOtpThrottle();
  assert.equal((await post({ primarySkill: 'plumbing' })).status, 202);
});

test('setup: one technician per category, a customer per category, a legacy (unclassified) technician, an admin', async () => {
  for (const slug of SLUGS) {
    W.techs[slug] = await registerAndSignIn('technician', TECH_DOCS, email('t_' + slug), {
      skill: slug,
    });
    await approve(W.techs[slug].user.id);
  }
  const t = await M.User.findById(W.techs.plumbing.user.id).lean();
  assert.equal(t.primarySkill, 'plumbing');
  assert.equal(t.skillStatus, 'approved');
  assert.equal(t.address.street, ADDRESS.street);
  assert.equal(t.city, 'Lahore');
  assert.equal(t.area, 'DHA');
  W.cust = await registerAndSignIn('customer', CUSTOMER_DOCS);
  W.legacyTech = await legacyUser('technician'); // verified, but no skill (pre-dates the skill field)
  const bcrypt = (await import('bcryptjs')).default;
  const addr = email('admin');
  await M.User.create({
    name: 'Admin',
    email: addr,
    passwordHash: await bcrypt.hash(PASSWORD, 4),
    role: 'admin',
  });
  const a = new Client();
  const l = await a.post('/auth/login', { email: addr, password: PASSWORD });
  await a.post('/auth/2fa/verify', { challengeToken: l.body.challengeToken, code: lastCode(addr) });
  W.admin = { c: a };
});

test('requests must use one of the six categories and a subtype of that category', async () => {
  const body = {
    title: 'Something broke',
    description: 'It stopped working yesterday evening',
    city: 'Lahore',
    area: 'DHA',
  };
  const post = (x) => W.cust.c.post('/requests', { ...body, ...x });
  assert.equal((await post({ category: 'Electrical' })).status, 400, 'legacy name rejected');
  assert.equal((await post({ category: 'carpentry' })).status, 400);
  assert.equal((await post({})).status, 400, 'no category');
  assert.equal(
    (await post({ category: 'plumbing', subtype: firstSub('ac_repair') })).status,
    400,
    'subtype of another category'
  );
  assert.equal((await post({ category: 'plumbing', subtype: firstSub('plumbing') })).status, 201);
  const mine = (await W.cust.c.get('/requests/mine')).body.items[0];
  assert.equal(mine.category, 'plumbing');
  assert.equal(mine.subtype, firstSub('plumbing'));
  assert.equal(
    (await W.cust.c.patch(`/requests/${mine._id}`, { category: 'ac_repair' })).status,
    400,
    'category cannot be edited after posting'
  );
});

for (const slug of SLUGS) {
  test(`STRICT MATCHING [${slug}]: only the ${slug} technician can see, open and bid`, async () => {
    const owner = W.techs[slug];
    const rq = await W.cust.c.post('/requests', {
      title: `Job for ${slug}`,
      description: 'Needs a technician urgently please',
      category: slug,
      subtype: firstSub(slug),
      city: 'Lahore',
      area: 'DHA',
    });
    assert.equal(rq.status, 201);
    const id = rq.body.item._id;
    W['req_' + slug] = id;
    // matching technician
    assert.ok(
      jobIds(await owner.c.get('/requests')).includes(id),
      'matching tech sees it in the list'
    );
    assert.equal((await owner.c.get(`/requests/${id}`)).status, 200);
    const bid = await owner.c.post(`/requests/${id}/bids`, {
      price: 1000,
      durationHours: 2,
      warrantyDays: 7,
      ...TERMS,
    });
    assert.equal(bid.status, 201, JSON.stringify(bid.body));
    // every other technician
    for (const other of SLUGS.filter((s) => s !== slug)) {
      const o = W.techs[other];
      const list = await o.c.get('/requests');
      assert.ok(!jobIds(list).includes(id), `${other} must not see it in the list`);
      assert.ok(
        list.body.items.every((x) => x.category === other),
        `${other} list only contains ${other}`
      );
      const forced = await o.c.get(`/requests?category=${slug}`);
      assert.ok(
        forced.body.items.every((x) => x.category === other),
        'category query parameter cannot widen the list'
      );
      const detail = await o.c.get(`/requests/${id}`);
      assert.equal(detail.status, 403, `${other} detail`);
      assert.equal(detail.body.code, 'CATEGORY_MISMATCH');
      const b = await o.c.post(`/requests/${id}/bids`, {
        price: 500,
        durationHours: 1,
        warrantyDays: 0,
        ...TERMS,
      });
      assert.equal(b.status, 403, `${other} bid`);
    }
    // legacy technician with no approved skill
    const lt = W.legacyTech.c;
    const ll = await lt.get('/requests');
    assert.deepEqual(ll.body.items, []);
    assert.equal(ll.body.needsSkill, true);
    const ld = await lt.get(`/requests/${id}`);
    assert.equal(ld.status, 403);
    assert.equal(ld.body.code, 'SKILL_NOT_APPROVED');
    assert.equal(
      (
        await lt.post(`/requests/${id}/bids`, {
          price: 500,
          durationHours: 1,
          warrantyDays: 0,
          ...TERMS,
        })
      ).status,
      403
    );
    assert.equal(
      await M.Bid.countDocuments({ request: id }),
      1,
      'only the matching technician has a bid'
    );
    // customer / anonymous behaviour unchanged
    assert.equal((await W.cust.c.get(`/requests/${id}`)).status, 200);
    assert.equal((await new Client().get(`/requests?category=${slug}`)).status, 200);
  });
}

test('invalid category query is rejected; tampered IDs are handled safely', async () => {
  assert.equal((await W.techs.plumbing.c.get('/requests?category=Electrical')).status, 400);
  assert.equal((await W.techs.plumbing.c.get('/requests/not-an-id')).status, 400);
  assert.equal((await W.techs.plumbing.c.get(`/requests/${W.req_ac_repair}`)).status, 403);
  assert.equal(
    (
      await W.techs.plumbing.c.post(`/requests/${W.req_ac_repair}/bids`, {
        price: 1,
        durationHours: 1,
        warrantyDays: 0,
        ...TERMS,
      })
    ).status,
    403
  );
});

test('blocked attempts are logged for admin review (admin only)', async () => {
  const ev = await W.admin.c.get('/admin/security-events');
  assert.equal(ev.status, 200);
  const types = new Set(ev.body.items.map((e) => e.type));
  assert.ok(
    types.has('category_mismatch') &&
      types.has('skill_not_approved') &&
      types.has('category_param_override'),
    [...types].join()
  );
  assert.ok(ev.body.items.every((e) => e.user?.name));
  assert.equal((await W.techs.plumbing.c.get('/admin/security-events')).status, 403);
  assert.equal((await new Client().get('/admin/security-events')).status, 401);
});

test('only matching technicians in the same city are notified about a new request', async () => {
  await M.Notification.deleteMany({});
  await W.cust.c.post('/requests', {
    title: 'Notify test',
    description: 'Pipe is leaking in the kitchen sink',
    category: 'plumbing',
    city: 'Lahore',
    area: 'DHA',
  });
  await new Promise((r) => setTimeout(r, 400));
  const got = (slug) =>
    M.Notification.countDocuments({ user: W.techs[slug].user.id, text: /Notify test/ });
  assert.equal(await got('plumbing'), 1);
  for (const s of SLUGS.filter((x) => x !== 'plumbing')) assert.equal(await got(s), 0, s);
  assert.equal(await M.Notification.countDocuments({ user: W.legacyTech.user.id }), 0);
});

test('technician listing is filtered by category and hides unclassified technicians', async () => {
  const all = await new Client().get('/technicians');
  assert.equal(all.body.items.length, 6, 'legacy/unclassified technician is not listed');
  assert.ok(
    all.body.items.every((t) => t.address === undefined && t.email === undefined),
    'no private fields in public listing'
  );
  for (const slug of SLUGS) {
    const r = await new Client().get(`/technicians?category=${slug}`);
    assert.equal(r.body.items.length, 1);
    assert.equal(r.body.items[0].primarySkill, slug);
  }
  assert.equal((await new Client().get('/technicians?category=bogus')).status, 400);
  assert.equal((await new Client().get('/technicians?city=lahore&area=dha')).body.items.length, 6);
  assert.equal((await new Client().get('/technicians?city=karachi')).body.items.length, 0);
});

for (const slug of SLUGS) {
  test(`DIRECT BOOKING [${slug}] only works with a technician of that category`, async () => {
    const d = {
      category: slug,
      subtype: firstSub(slug),
      description: 'Please come and fix this problem',
      city: 'Lahore',
      area: 'DHA',
      preferredAt: when(),
      ...TERMS,
    };
    const ok = await W.cust.c.post('/bookings/direct', {
      ...d,
      technicianId: W.techs[slug].user.id,
    });
    assert.equal(ok.status, 201, JSON.stringify(ok.body));
    const wrong = SLUGS.find((s) => s !== slug);
    const bad = await W.cust.c.post('/bookings/direct', {
      ...d,
      technicianId: W.techs[wrong].user.id,
    });
    assert.equal(bad.status, 400);
    assert.equal(bad.body.code, 'CATEGORY_MISMATCH');
    assert.equal(
      (await W.cust.c.post('/bookings/direct', { ...d, technicianId: W.legacyTech.user.id }))
        .status,
      400,
      'unclassified technician cannot be booked'
    );
    assert.equal(
      (
        await W.cust.c.post('/bookings/direct', {
          ...d,
          category: 'Plumbing',
          technicianId: W.techs[slug].user.id,
        })
      ).status,
      400,
      'legacy name'
    );
    W['booking_' + slug] = ok.body.item._id;
  });
}

test('RECHECK on accepting: technician whose skill changed after bidding / being booked cannot be confirmed', async () => {
  // direct booking: skill removed after request -> accept is refused
  const id = W.booking_electrical_work;
  await M.User.updateOne(
    { _id: W.techs.electrical_work.user.id },
    { $set: { primarySkill: 'plumbing' } }
  );
  const r = await W.techs.electrical_work.c.patch(`/bookings/${id}/respond`, {
    decision: 'accept',
    price: 900,
    warrantyDays: 5,
    ...TERMS,
  });
  assert.equal(r.status, 403);
  assert.equal(r.body.code, 'CATEGORY_MISMATCH');
  assert.equal((await M.Booking.findById(id)).status, 'requested');
  // bid acceptance: bid exists for an electrical request, technician now plumbing -> customer cannot accept it
  const bid = await M.Bid.findOne({ request: W.req_electrical_work });
  const a = await W.cust.c.post(`/bids/${bid.id}/accept`, TERMS);
  assert.equal(a.status, 403);
  assert.equal(
    (await M.RepairRequest.findById(W.req_electrical_work)).status,
    'open',
    'request untouched'
  );
  assert.equal(await M.Booking.countDocuments({ request: W.req_electrical_work }), 0);
  await M.User.updateOne(
    { _id: W.techs.electrical_work.user.id },
    { $set: { primarySkill: 'electrical_work' } }
  );
  const ok = await W.cust.c.post(`/bids/${bid.id}/accept`, TERMS);
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
});

test('ADDRESS PRIVACY: technician sees only city+area until the booking is accepted', async () => {
  const tech = W.techs.ac_repair,
    cust = W.cust;
  const create = await cust.c.post('/bookings/direct', {
    technicianId: tech.user.id,
    category: 'ac_repair',
    description: 'AC is not cooling at all today',
    city: 'Lahore',
    area: 'DHA',
    preferredAt: when(),
    ...TERMS,
  });
  const id = create.body.item._id;
  const mineCust = (await cust.c.get('/bookings/mine')).body.items.find((b) => b._id === id);
  assert.equal(mineCust.serviceAddress.street, ADDRESS.street, 'customer sees own full address');
  const before = (await tech.c.get('/bookings/mine')).body.items.find((b) => b._id === id);
  assert.deepEqual(
    Object.keys(before.serviceAddress).sort(),
    ['area', 'city'],
    'before acceptance only city + area'
  );
  assert.equal(
    JSON.stringify(before).includes(ADDRESS.street) ||
      JSON.stringify(before).includes(ADDRESS.houseNumber) ||
      JSON.stringify(before).includes(ADDRESS.landmark),
    false
  );
  const acc = await tech.c.patch(`/bookings/${id}/respond`, {
    decision: 'accept',
    price: 2000,
    warrantyDays: 10,
    ...TERMS,
  });
  assert.equal(
    acc.body.item.serviceAddress.street,
    ADDRESS.street,
    'after acceptance full address is revealed'
  );
  const after = (await tech.c.get('/bookings/mine')).body.items.find((b) => b._id === id);
  assert.equal(after.serviceAddress.houseNumber, ADDRESS.houseNumber);
  assert.equal(after.serviceAddress.landmark, ADDRESS.landmark);
  const cancelled = await tech.c.patch(`/bookings/${id}/cancel`);
  assert.equal(cancelled.status, 200);
  assert.deepEqual(
    Object.keys(cancelled.body.item.serviceAddress).sort(),
    ['area', 'city'],
    'hidden again once cancelled'
  );
  // declined request never leaks it either
  const c2 = await cust.c.post('/bookings/direct', {
    technicianId: tech.user.id,
    category: 'ac_repair',
    description: 'Another AC problem to be fixed',
    city: 'Lahore',
    area: 'DHA',
    preferredAt: when(),
    ...TERMS,
  });
  const dec = await tech.c.patch(`/bookings/${c2.body.item._id}/respond`, { decision: 'decline' });
  assert.equal(dec.body.item.serviceAddress.street, undefined);
  // service location different from the profile address -> full profile address is NOT attached
  const c3 = await cust.c.post('/bookings/direct', {
    technicianId: tech.user.id,
    category: 'ac_repair',
    description: 'AC repair needed at my parents house',
    city: 'Karachi',
    area: 'Clifton',
    preferredAt: when(),
    ...TERMS,
  });
  const stored = await M.Booking.findById(c3.body.item._id).lean();
  assert.equal(stored.serviceAddress.street, undefined);
  // bid-accepted booking reveals the address (booking is confirmed)
  const bidBooking = (await tech.c.get('/bookings/mine')).body.items.find(
    (b) => b.request && String(b.request) === W.req_ac_repair
  );
  assert.equal(bidBooking, undefined, 'no booking yet for the unaccepted ac request');
  const bid = await M.Bid.findOne({ request: W.req_ac_repair });
  await cust.c.post(`/bids/${bid.id}/accept`, TERMS);
  const bb = (await tech.c.get('/bookings/mine')).body.items.find(
    (b) => String(b.request) === W.req_ac_repair
  );
  assert.equal(bb.serviceAddress.street, ADDRESS.street);
});

test('ADDRESS PRIVACY: public APIs and other users never expose addresses', async () => {
  const anon = new Client();
  const blobs = [
    await anon.get('/requests'),
    await anon.get(`/requests/${W.req_plumbing}`),
    await anon.get('/technicians'),
    await anon.get(`/technicians/${W.techs.plumbing.user.id}`),
  ];
  for (const r of blobs) {
    const s = JSON.stringify(r.body);
    assert.equal(r.status, 200);
    for (const v of [ADDRESS.street, ADDRESS.houseNumber, ADDRESS.landmark, ADDRESS.postalCode])
      assert.equal(s.includes(v), false, `leaked ${v}`);
  }
  const other = await registerAndSignIn('customer', CUSTOMER_DOCS);
  assert.equal(
    JSON.stringify((await other.c.get('/bookings/mine')).body).includes(ADDRESS.street),
    false
  );
  assert.equal(
    JSON.stringify((await other.c.get('/technicians')).body).includes(ADDRESS.street),
    false
  );
  const me = await W.techs.plumbing.c.get('/auth/me');
  assert.equal(me.body.user.address.street, ADDRESS.street, 'a user sees their own address');
});

test('profile: address update is validated and synced; technicians cannot change skill directly', async () => {
  const t = W.techs.washing_machine_repair.c;
  assert.equal((await t.patch('/profile', { primarySkill: 'plumbing' })).status, 403);
  assert.equal(
    (await t.patch('/profile', { skillStatus: 'approved', name: 'Hacker' })).status,
    403
  );
  assert.equal(
    (await t.patch('/profile', { skills: ['Plumbing'] })).status,
    400,
    'free-text skills are gone'
  );
  assert.equal(
    (await M.User.findById(W.techs.washing_machine_repair.user.id)).primarySkill,
    'washing_machine_repair'
  );
  assert.equal((await t.patch('/profile', { address: { ...ADDRESS, street: '' } })).status, 400);
  const ok = await t.patch('/profile', {
    address: { ...ADDRESS, city: 'Karachi', area: 'Clifton' },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.city, 'Karachi');
  assert.equal(ok.body.user.address.area, 'Clifton');
  await t.patch('/profile', { address: ADDRESS });
  const sub = Object.keys(CATEGORIES.washing_machine_repair.subtypes);
  assert.equal((await t.patch('/profile', { subtypes: [sub[0], sub[1]] })).status, 200);
  assert.equal(
    (await t.patch('/profile', { subtypes: [firstSub('plumbing')] })).status,
    400,
    'subtype of another category'
  );
  assert.equal((await W.cust.c.patch('/profile', { subtypes: [sub[0]] })).status, 400);
  assert.equal((await W.cust.c.patch('/profile', { primarySkill: 'plumbing' })).status, 403);
});

test('skill change workflow needs admin approval and switches visibility', async () => {
  const t = W.techs.general_appliance_repair;
  const id = W.req_general_appliance_repair;
  assert.equal(
    (await t.c.post('/skill-change-requests', { requestedSkill: 'general_appliance_repair' }))
      .status,
    400,
    'same skill'
  );
  assert.equal(
    (await t.c.post('/skill-change-requests', { requestedSkill: 'welding' })).status,
    400
  );
  const req = await t.c.post('/skill-change-requests', {
    requestedSkill: 'plumbing',
    reason: 'I am a plumber now',
  });
  assert.equal(req.status, 201);
  assert.equal(
    (await t.c.post('/skill-change-requests', { requestedSkill: 'ac_repair' })).status,
    409,
    'one pending request at a time'
  );
  assert.equal(
    (await M.User.findById(t.user.id)).primarySkill,
    'general_appliance_repair',
    'nothing changes until approved'
  );
  assert.ok(jobIds(await t.c.get('/requests')).includes(id));
  // permissions
  assert.equal(
    (await t.c.patch(`/admin/skill-requests/${req.body.item._id}`, { decision: 'approved' }))
      .status,
    403,
    'technician cannot approve own request'
  );
  assert.equal((await W.cust.c.get('/admin/skill-requests')).status, 403);
  assert.equal(
    (await t.c.patch(`/admin/technicians/${t.user.id}/skill`, { primarySkill: 'plumbing' })).status,
    403
  );
  const list = await W.admin.c.get('/admin/skill-requests?status=pending');
  assert.equal(list.body.items.length, 1);
  assert.equal(list.body.items[0].technician.name.startsWith('Test'), true);
  const rej = await W.admin.c.patch(`/admin/skill-requests/${req.body.item._id}`, {
    decision: 'rejected',
    note: 'Need proof',
  });
  assert.equal(rej.status, 200);
  assert.equal(
    (await W.admin.c.patch(`/admin/skill-requests/${req.body.item._id}`, { decision: 'approved' }))
      .status,
    409,
    'already decided'
  );
  assert.equal((await M.User.findById(t.user.id)).primarySkill, 'general_appliance_repair');
  const req2 = await t.c.post('/skill-change-requests', { requestedSkill: 'plumbing' });
  assert.equal(req2.status, 201);
  assert.equal(
    (await W.admin.c.patch(`/admin/skill-requests/${req2.body.item._id}`, { decision: 'approved' }))
      .status,
    200
  );
  const u = await M.User.findById(t.user.id);
  assert.equal(u.primarySkill, 'plumbing');
  assert.equal(u.skillStatus, 'approved');
  assert.equal(
    u.skills.includes('General Home Appliance Repair'),
    false,
    'old category tag removed'
  );
  assert.ok(u.skills.includes('Plumbing'));
  assert.ok(!jobIds(await t.c.get('/requests')).includes(id), 'no longer sees the old category');
  assert.ok(jobIds(await t.c.get('/requests')).includes(W.req_plumbing), 'now sees plumbing');
  assert.equal((await t.c.get(`/requests/${id}`)).status, 403);
  // direct admin update
  const set = await W.admin.c.patch(`/admin/technicians/${t.user.id}/skill`, {
    primarySkill: 'general_appliance_repair',
  });
  assert.equal(set.status, 200);
  assert.equal(
    (await W.admin.c.patch(`/admin/technicians/${t.user.id}/skill`, { primarySkill: 'x' })).status,
    400
  );
  assert.ok(
    (await M.AdminAuditLog.exists({ action: 'skill.approved' })) &&
      (await M.AdminAuditLog.exists({ action: 'skill.admin_set' }))
  );
  const techs = await W.admin.c.get('/admin/technicians');
  const row = techs.body.items.find((x) => x._id === t.user.id);
  assert.equal(row.primarySkill, 'general_appliance_repair');
  assert.equal(row.address.street, ADDRESS.street, 'admin sees structured address');
});

test('PUBLIC_JOB_BROWSING=false requires sign-in for jobs', async () => {
  process.env.PUBLIC_JOB_BROWSING = 'false';
  try {
    assert.equal((await new Client().get('/requests')).status, 401);
    assert.equal((await new Client().get(`/requests/${W.req_plumbing}`)).status, 401);
    assert.equal((await W.cust.c.get('/requests')).status, 200);
  } finally {
    delete process.env.PUBLIC_JOB_BROWSING;
  }
});

test('MIGRATION: old categories, old city/area users and unclassified technicians are handled without data loss', async () => {
  const col = (m) => m.collection;
  const oid = () => new (await_mongoose().Types.ObjectId)();
  function await_mongoose() {
    return M.User.base;
  }
  const cust = oid(),
    tech = oid();
  const now = new Date();
  await col(M.User).insertMany([
    {
      _id: cust,
      name: 'Old Customer',
      email: 'oldc@example.com',
      passwordHash: 'x',
      role: 'customer',
      city: 'Multan',
      area: 'Gulgasht',
      createdAt: now,
      updatedAt: now,
    },
    {
      _id: tech,
      name: 'Old Tech',
      email: 'oldt@example.com',
      passwordHash: 'x',
      role: 'technician',
      verification: 'approved',
      city: 'Multan',
      area: 'Cantt',
      skills: ['AC repair', 'fans'],
      createdAt: now,
      updatedAt: now,
    },
  ]);
  const names = [
    'Electrical',
    'Fan Repair',
    'AC Service',
    'Plumbing',
    'Refrigerator',
    'Washing Machine',
    'Appliance Repair',
    'Carpentry',
  ];
  const ids = [];
  for (const name of names) {
    const r = oid();
    ids.push(r);
    await col(M.RepairRequest).insertOne({
      _id: r,
      customer: cust,
      title: 'Old ' + name,
      description: 'Legacy description here',
      category: name,
      city: 'Multan',
      area: 'Gulgasht',
      status: 'open',
      images: [],
      createdAt: now,
      updatedAt: now,
    });
  }
  const bk = oid();
  await col(M.Booking).insertOne({
    _id: bk,
    customer: cust,
    technician: tech,
    category: 'AC Service',
    description: 'old',
    city: 'Multan',
    area: 'Gulgasht',
    price: 1500,
    warrantyDays: 7,
    source: 'direct',
    status: 'completed',
    createdAt: now,
    updatedAt: now,
  });
  const bid = oid();
  await col(M.Bid).insertOne({
    _id: bid,
    request: ids[2],
    technician: tech,
    price: 100,
    durationHours: 1,
    warrantyDays: 1,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  });
  await col(M.Review).insertOne({
    booking: bk,
    customer: cust,
    technician: tech,
    rating: 5,
    comment: 'great',
    createdAt: now,
    updatedAt: now,
  });
  await col(M.Warranty).insertOne({
    booking: bk,
    customer: cust,
    technician: tech,
    number: 'UB-OLD',
    category: 'AC Service',
    coveredFault: 'compressor',
    days: 7,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  });

  const first = await runMigrations(() => {});
  assert.ok(
    first.categories >= 10 && first.addresses === 2 && first.techniciansNeedingSkill >= 1,
    JSON.stringify(first)
  );
  const cat = async (i) => await M.RepairRequest.findById(ids[i]).lean();
  assert.equal((await cat(0)).category, 'electrical_work');
  assert.equal((await cat(1)).category, 'electrical_work');
  assert.equal((await cat(1)).legacyCategory, 'Fan Repair');
  assert.equal((await cat(2)).category, 'ac_repair');
  assert.equal((await cat(3)).category, 'plumbing');
  assert.equal((await cat(4)).category, 'refrigerator_repair');
  assert.equal((await cat(5)).category, 'washing_machine_repair');
  assert.equal((await cat(6)).category, 'general_appliance_repair');
  assert.equal((await cat(7)).category, 'general_appliance_repair');
  assert.equal(
    (await cat(7)).legacyCategory,
    'Carpentry',
    'unknown names fall back safely and are preserved'
  );
  assert.equal((await M.Booking.findById(bk).lean()).category, 'ac_repair');
  assert.equal((await M.Warranty.findOne({ number: 'UB-OLD' }).lean()).category, 'ac_repair');
  const c = await M.User.findById(cust).lean();
  assert.equal(c.address.city, 'Multan');
  assert.equal(c.address.area, 'Gulgasht');
  assert.equal(c.city, 'Multan', 'legacy fields preserved');
  const t = await M.User.findById(tech).lean();
  assert.equal(t.skillStatus, 'needs_selection');
  assert.equal(t.primarySkill ?? null, null, 'skill is never guessed');
  assert.deepEqual(t.skills, ['AC repair', 'fans']);
  assert.equal(await M.Bid.countDocuments({ _id: bid }), 1);
  assert.equal(await M.Review.countDocuments({ booking: bk }), 1);
  const second = await runMigrations(() => {});
  assert.deepEqual(
    second,
    { categories: 0, addresses: 0, techniciansNeedingSkill: 0 },
    'idempotent'
  );
  // an old customer can log in and an old (unclassified) technician sees nothing until approved
  const lc = new Client();
  await resetOtpThrottle();
  const l = await lc.post('/auth/login', { email: 'oldc@example.com', password: PASSWORD });
  assert.equal(l.status, 401, 'fake hash cannot log in (sanity)');
  // legacy technician requests a skill, admin approves
  const bcrypt = (await import('bcryptjs')).default;
  await M.User.updateOne({ _id: tech }, { $set: { passwordHash: await bcrypt.hash(PASSWORD, 4) } });
  const tc = new Client();
  await resetOtpThrottle();
  const l2 = await tc.post('/auth/login', { email: 'oldt@example.com', password: PASSWORD });
  await tc.post('/auth/2fa/verify', {
    challengeToken: l2.body.challengeToken,
    code: lastCode('oldt@example.com'),
  });
  const lst = await tc.get('/requests');
  assert.deepEqual(lst.body.items, []);
  assert.equal(lst.body.needsSkill, true);
  const sr = await tc.post('/skill-change-requests', { requestedSkill: 'ac_repair' });
  assert.equal(sr.status, 201);
  assert.equal(sr.body.item.fromSkill, null);
  await W.admin.c.patch(`/admin/skill-requests/${sr.body.item._id}`, { decision: 'approved' });
  assert.ok(
    jobIds(await tc.get('/requests')).includes(String(ids[2])),
    'after approval sees migrated AC jobs'
  );
  assert.ok(!jobIds(await tc.get('/requests')).includes(String(ids[3])));
  assert.ok(
    (await M.User.findById(tech).lean()).skills.includes('AC repair'),
    'old tags kept for first-time selection'
  );
});
