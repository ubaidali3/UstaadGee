// Integration tests for the legal / terms system. Run with a THROWAWAY database:
//   TEST_MONGO_URI=mongodb://127.0.0.1:27017/ustaadbid_test npm test
process.env.TEST_DB_SUFFIX = '_legal';
const {
  test,
  assert,
  mongoose,
  M,
  Client,
  LEGAL_DOCUMENTS,
  SERVICE_TERMS_VERSION,
  lastCode,
  docs,
  CUSTOMER_DOCS,
  TECH_DOCS,
  PASSWORD,
  email,
  ADDRESS,
  registerAndSignIn,
  legacyUser,
  resetOtpThrottle,
  TERMS,
} = await import('./helpers.mjs');

test('public legal metadata is available without login', async () => {
  const r = await new Client().get('/legal/documents');
  assert.equal(r.status, 200);
  assert.equal(r.body.documents.length, 7);
  assert.deepEqual(r.body.required.customer, ['terms', 'customer_agreement', 'privacy']);
  assert.deepEqual(r.body.required.technician, ['terms', 'technician_agreement', 'privacy']);
});

test('registration is rejected on the backend without valid legal acceptance', async () => {
  const c = new Client();
  const base = { name: 'Test User', password: PASSWORD, role: 'customer', address: ADDRESS };
  const cases = [
    ['no acceptance field', { acceptedDocuments: undefined }, 400],
    ['empty acceptance', { acceptedDocuments: [] }, 400],
    ['missing privacy policy', { acceptedDocuments: docs('terms', 'customer_agreement') }, 400],
    ['customer submitting technician agreement instead', { acceptedDocuments: TECH_DOCS }, 400],
    ['unknown document type', { acceptedDocuments: [{ type: 'bogus', version: '1.0' }] }, 400],
    [
      'outdated version',
      { acceptedDocuments: CUSTOMER_DOCS.map((d) => ({ ...d, version: '0.1' })) },
      409,
    ],
  ];
  for (const [name, extra, status] of cases) {
    const r = await c.post('/auth/register', { ...base, email: email('rej'), ...extra });
    assert.equal(r.status, status, `${name}: ${JSON.stringify(r.body)}`);
    assert.ok(!r.body.challengeToken, name);
  }
  const t = await c.post('/auth/register', {
    name: 'Tech',
    email: email('rej'),
    password: PASSWORD,
    role: 'technician',
    acceptedDocuments: CUSTOMER_DOCS,
    address: ADDRESS,
    primarySkill: 'plumbing',
  });
  assert.equal(t.status, 400, 'technician must accept the Technician Agreement');
  assert.equal(await M.User.countDocuments({ name: { $in: ['Test User', 'Tech'] } }), 0);
});

test('customer registration stores user, role, document types, versions and timestamps', async () => {
  const before = Date.now();
  const { user } = await registerAndSignIn('customer', CUSTOMER_DOCS);
  const rows = await M.LegalAcceptance.find({ user: user.id }).lean();
  assert.deepEqual(rows.map((x) => x.documentType).sort(), [
    'customer_agreement',
    'privacy',
    'terms',
  ]);
  for (const x of rows) {
    assert.equal(x.role, 'customer');
    assert.equal(x.version, LEGAL_DOCUMENTS[x.documentType].version);
    assert.equal(x.source, 'registration');
    assert.ok(x.acceptedAt.getTime() >= before - 1000 && x.acceptedAt.getTime() <= Date.now());
  }
});

test('technician registration stores the Technician Agreement', async () => {
  const { user } = await registerAndSignIn('technician', TECH_DOCS);
  const rows = await M.LegalAcceptance.find({ user: user.id }).lean();
  assert.deepEqual(rows.map((x) => x.documentType).sort(), [
    'privacy',
    'technician_agreement',
    'terms',
  ]);
  assert.ok(rows.every((x) => x.role === 'technician'));
});

test('the verify step cannot be used to skip acceptance (registration started without it)', async () => {
  const { issueEmailChallenge } = await import('../src/services/emailOtp.js');
  const addr = email('bypass');
  await resetOtpThrottle();
  const token = await issueEmailChallenge({
    email: addr,
    purpose: 'register',
    pending: { name: 'No Legal', email: addr, passwordHash: 'x'.repeat(20), role: 'customer' },
  });
  const c = new Client();
  const r = await c.post('/auth/2fa/verify', { challengeToken: token, code: lastCode(addr) });
  assert.equal(r.status, 400);
  assert.equal(r.body.code, 'LEGAL_ACCEPTANCE_REQUIRED');
  assert.equal(await M.User.countDocuments({ email: addr }), 0);
});

test('acceptance records are append-only', async () => {
  const { user } = await registerAndSignIn('customer', CUSTOMER_DOCS);
  const row = await M.LegalAcceptance.findOne({ user: user.id, documentType: 'terms' });
  await assert.rejects(
    () => M.LegalAcceptance.updateOne({ _id: row._id }, { $set: { version: '9.9' } }),
    /append-only/
  );
  await assert.rejects(() => M.LegalAcceptance.deleteOne({ _id: row._id }), /append-only/);
  await assert.rejects(() => M.LegalAcceptance.deleteMany({ user: user.id }), /append-only/);
  row.version = '9.9';
  await row.save();
  assert.equal(
    (await M.LegalAcceptance.findById(row._id).lean()).version,
    LEGAL_DOCUMENTS.terms.version,
    'immutable fields ignore edits'
  );
  await assert.rejects(
    () =>
      M.LegalAcceptance.create({
        user: user.id,
        role: 'customer',
        documentType: 'terms',
        version: LEGAL_DOCUMENTS.terms.version,
        acceptedAt: new Date(),
        source: 'registration',
      }),
    /duplicate|E11000/i
  );
});

test('existing users: prompted to accept, then accepted via /legal/accept; new versions create new rows', async () => {
  const { c, user } = await legacyUser('customer');
  let s = (await c.get('/legal/my-status')).body;
  assert.equal(s.compliant, false);
  assert.deepEqual(s.pending.sort(), ['customer_agreement', 'privacy', 'terms']);
  assert.equal((await c.post('/legal/accept', { acceptedDocuments: docs('terms') })).status, 400);
  assert.equal(
    (
      await c.post('/legal/accept', {
        acceptedDocuments: CUSTOMER_DOCS.map((d) => ({ ...d, version: '0.0' })),
      })
    ).status,
    409
  );
  assert.equal((await c.post('/legal/accept', { acceptedDocuments: CUSTOMER_DOCS })).status, 201);
  assert.equal((await c.get('/legal/my-status')).body.compliant, true);
  assert.equal(
    (await c.post('/legal/accept', { acceptedDocuments: CUSTOMER_DOCS })).status,
    201,
    'idempotent'
  );
  assert.equal(await M.LegalAcceptance.countDocuments({ user: user.id }), 3);
  // Simulate a user who accepted an OLDER version: they are outdated, and old history is kept.
  const { user: old } = await registerAndSignIn('customer', CUSTOMER_DOCS);
  await M.LegalAcceptance.collection.updateMany(
    { user: new mongoose.Types.ObjectId(old.id), documentType: 'terms' },
    { $set: { version: '0.9' } }
  );
  const oc = new Client();
  const addr = old.email;
  await resetOtpThrottle();
  const l = await oc.post('/auth/login', { email: addr, password: PASSWORD });
  await oc.post('/auth/2fa/verify', {
    challengeToken: l.body.challengeToken,
    code: lastCode(addr),
  });
  s = (await oc.get('/legal/my-status')).body;
  assert.deepEqual(s.pending, ['terms']);
  await oc.post('/legal/accept', { acceptedDocuments: CUSTOMER_DOCS });
  s = (await oc.get('/legal/my-status')).body;
  assert.equal(s.compliant, true);
  assert.deepEqual(
    s.history
      .filter((h) => h.documentType === 'terms')
      .map((h) => h.version)
      .sort(),
    ['0.9', '1.0']
  );
});

test('LEGAL_ENFORCE_REACCEPTANCE blocks activity only for non-compliant users, and only when enabled', async () => {
  const { c } = await legacyUser('customer');
  const body = {
    title: 'Fan is broken',
    description: 'Ceiling fan will not start at all',
    category: 'electrical_work',
    city: 'Lahore',
    area: 'Gulberg',
  };
  assert.equal(
    (await c.post('/requests', body)).status,
    201,
    'flag off: legacy users keep working'
  );
  process.env.LEGAL_ENFORCE_REACCEPTANCE = 'true';
  try {
    const blocked = await c.post('/requests', body);
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.code, 'LEGAL_REACCEPT_REQUIRED');
    await c.post('/legal/accept', { acceptedDocuments: CUSTOMER_DOCS });
    assert.equal((await c.post('/requests', body)).status, 201);
  } finally {
    process.env.LEGAL_ENFORCE_REACCEPTANCE = 'false';
  }
});

// ---------- Booking confirmation + disputes + admin ----------
const world = {};
test('setup: customer, technician (approved), second customer, admin', async () => {
  world.cust = await registerAndSignIn('customer', CUSTOMER_DOCS);
  world.tech = await registerAndSignIn('technician', TECH_DOCS);
  world.other = await registerAndSignIn('customer', CUSTOMER_DOCS);
  world.tech2 = await registerAndSignIn('technician', TECH_DOCS);
  await M.User.updateMany(
    { _id: { $in: [world.tech.user.id, world.tech2.user.id] } },
    { $set: { verification: 'approved' } }
  );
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
  world.admin = { c: a };
});

test('bidding and bid acceptance require service-term confirmation, and both confirmations are stored', async () => {
  const { cust, tech } = world;
  const rq = await cust.c.post('/requests', {
    title: 'AC not cooling',
    description: 'Split AC runs but does not cool the room',
    category: 'ac_repair',
    city: 'Lahore',
    area: 'DHA',
  });
  assert.equal(rq.status, 201);
  const rid = rq.body.item._id;
  const bid = { price: 3000, durationHours: 2, warrantyDays: 30 };
  assert.equal((await tech.c.post(`/requests/${rid}/bids`, bid)).status, 400, 'no confirmation');
  assert.equal(
    (
      await tech.c.post(`/requests/${rid}/bids`, {
        ...bid,
        serviceTermsAccepted: false,
        serviceTermsVersion: SERVICE_TERMS_VERSION,
      })
    ).status,
    400
  );
  assert.equal(
    (
      await tech.c.post(`/requests/${rid}/bids`, {
        ...bid,
        serviceTermsAccepted: true,
        serviceTermsVersion: '0.1',
      })
    ).status,
    409
  );
  const ok = await tech.c.post(`/requests/${rid}/bids`, { ...bid, ...TERMS });
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  assert.ok(ok.body.item.serviceTermsAcceptedAt);
  const bidId = ok.body.item._id;
  assert.equal(
    (await cust.c.post(`/bids/${bidId}/accept`)).status,
    400,
    'customer must confirm too'
  );
  assert.equal(
    (
      await cust.c.post(`/bids/${bidId}/accept`, {
        serviceTermsAccepted: true,
        serviceTermsVersion: '0.1',
      })
    ).status,
    409
  );
  const acc = await cust.c.post(`/bids/${bidId}/accept`, TERMS);
  assert.equal(acc.status, 201, JSON.stringify(acc.body));
  const b = await M.Booking.findById(acc.body.item._id).lean();
  assert.equal(b.status, 'confirmed', 'status logic unchanged');
  assert.equal(b.price, 3000);
  assert.ok(b.serviceTerms.customerAcceptedAt && b.serviceTerms.technicianAcceptedAt);
  assert.equal(b.serviceTerms.customerVersion, SERVICE_TERMS_VERSION);
  assert.equal(b.serviceTerms.documentVersions.cancellation, LEGAL_DOCUMENTS.cancellation.version);
  world.bidBooking = b;
});

test('direct booking: customer confirms at request time, technician confirms when accepting', async () => {
  const { cust, tech } = world;
  const when = new Date(Date.now() + 86400000).toISOString();
  const d = {
    technicianId: tech.user.id,
    category: 'ac_repair',
    description: 'Kitchen split AC is leaking constantly',
    city: 'Lahore',
    area: 'DHA',
    preferredAt: when,
  };
  assert.equal((await cust.c.post('/bookings/direct', d)).status, 400);
  const created = await cust.c.post('/bookings/direct', { ...d, ...TERMS });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = created.body.item._id;
  assert.equal(created.body.item.status, 'requested');
  assert.equal(
    (
      await tech.c.patch(`/bookings/${id}/respond`, {
        decision: 'accept',
        price: 1500,
        warrantyDays: 14,
      })
    ).status,
    400,
    'technician must confirm'
  );
  const ok = await tech.c.patch(`/bookings/${id}/respond`, {
    decision: 'accept',
    price: 1500,
    warrantyDays: 14,
    ...TERMS,
  });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  const b = await M.Booking.findById(id).lean();
  assert.equal(b.status, 'confirmed');
  assert.ok(b.serviceTerms.customerAcceptedAt && b.serviceTerms.technicianAcceptedAt);
  // Declining needs no terms (nothing is being agreed).
  const c2 = await cust.c.post('/bookings/direct', { ...d, ...TERMS });
  assert.equal(
    (await tech.c.patch(`/bookings/${c2.body.item._id}/respond`, { decision: 'decline' })).status,
    200
  );
  world.directBooking = b;
});

test('existing booking, warranty and claim flow still works end to end', async () => {
  const { cust, tech } = world;
  const id = world.bidBooking._id;
  assert.equal(
    (await tech.c.patch(`/bookings/${id}/status`, { status: 'in_progress' })).status,
    200
  );
  assert.equal(
    (await tech.c.patch(`/bookings/${id}/status`, { status: 'awaiting_confirmation' })).status,
    200
  );
  assert.equal((await cust.c.patch(`/bookings/${id}/status`, { status: 'completed' })).status, 200);
  assert.equal((await tech.c.post(`/bookings/${id}/cash`)).status, 200);
  assert.equal((await cust.c.post(`/bookings/${id}/cash`)).status, 200);
  const w = await tech.c.post(`/bookings/${id}/warranty`, {
    coveredFault: 'Compressor and gas refill',
  });
  assert.equal(w.status, 201);
  const cl = await cust.c.post(`/warranties/${w.body.item._id}/claims`, {
    description: 'Same cooling fault is back again',
  });
  assert.equal(cl.status, 201);
  assert.equal(
    (await tech.c.patch(`/claims/${cl.body.item._id}/status`, { status: 'reviewing' })).status,
    200
  );
  assert.equal(
    (await cust.c.post(`/bookings/${id}/reviews`, { rating: 5, comment: 'good' })).status,
    201
  );
  world.claim = cl.body.item;
  assert.equal((await new Client().get('/technicians')).status, 200);
  assert.equal((await new Client().get('/requests')).status, 200);
  // Privacy: public request endpoints must not reveal who the customer is.
  const pubList = await new Client().get('/requests');
  assert.ok(pubList.body.items.length > 0);
  assert.ok(
    pubList.body.items.every((x) => x.customer === undefined),
    'GET /requests leaks customer'
  );
  const pubOne = await new Client().get(`/requests/${pubList.body.items[0]._id}`);
  assert.equal(pubOne.status, 200);
  assert.equal(pubOne.body.item.customer, undefined, 'GET /requests/:id leaks customer');
});

test('disputes: typed reports with evidence, role rules, legacy payloads, and private notes', async () => {
  const { cust, tech, other, admin } = world;
  const booking = world.bidBooking._id;
  const evidence = ['https://res.cloudinary.com/demo/image/upload/damage1.jpg'];
  const legacy = await cust.c.post('/disputes', {
    booking,
    reason: 'Old style report with no type',
  });
  assert.equal(legacy.status, 201);
  assert.equal(legacy.body.item.type, 'other');
  const pd = await cust.c.post('/disputes', {
    booking,
    type: 'property_damage',
    reason: 'Wall tile cracked during AC installation',
    evidence,
  });
  assert.equal(pd.status, 201, JSON.stringify(pd.body));
  assert.deepEqual(pd.body.item.evidence, evidence);
  assert.equal(pd.body.item.investigationNotes, undefined);
  assert.equal(
    (
      await cust.c.post('/disputes', {
        booking,
        type: 'property_damage',
        reason: 'Bad evidence url used here',
        evidence: ['https://evil.example/x.jpg'],
      })
    ).status,
    400
  );
  assert.equal(
    (
      await cust.c.post('/disputes', {
        booking,
        type: 'nonsense',
        reason: 'Unknown report type here',
      })
    ).status,
    400
  );
  assert.equal(
    (
      await tech.c.post('/disputes', {
        booking,
        type: 'poor_workmanship',
        reason: 'Technician cannot report workmanship',
      })
    ).status,
    400
  );
  assert.equal(
    (
      await cust.c.post('/disputes', {
        booking,
        type: 'customer_misconduct',
        reason: 'Customer cannot report customer misconduct',
      })
    ).status,
    400
  );
  assert.equal(
    (
      await tech.c.post('/disputes', {
        booking,
        type: 'customer_misconduct',
        reason: 'Customer was abusive during the visit',
      })
    ).status,
    201
  );
  assert.equal(
    (
      await tech.c.post('/disputes', {
        booking,
        type: 'warranty_dispute',
        claim: world.claim._id,
        reason: 'Claim is outside the warranty terms',
      })
    ).status,
    201
  );
  assert.equal(
    (
      await other.c.post('/disputes', {
        booking,
        type: 'property_damage',
        reason: 'I am not part of this booking at all',
      })
    ).status,
    403
  );
  // Admin investigation.
  const list = await admin.c.get('/admin/disputes');
  assert.equal(list.status, 200);
  const d = list.body.items.find((x) => x.type === 'property_damage');
  assert.ok(d);
  assert.equal((await cust.c.get('/admin/disputes')).status, 403);
  assert.equal(
    (await cust.c.post(`/admin/disputes/${d._id}/notes`, { note: 'let me in' })).status,
    403
  );
  assert.equal((await cust.c.get(`/admin/disputes/${d._id}/context`)).status, 403);
  assert.equal((await new Client().get(`/admin/disputes/${d._id}/context`)).status, 401);
  // chat for context
  const conv = await cust.c.post(`/bookings/${booking}/conversation`);
  await cust.c.post(`/conversations/${conv.body.item._id}/messages`, {
    text: 'The tile cracked when you drilled',
  });
  const note = await admin.c.post(`/admin/disputes/${d._id}/notes`, {
    note: 'Asked both parties for photos.',
  });
  assert.equal(note.status, 201);
  assert.equal(note.body.item.status, 'under_review');
  assert.equal(note.body.item.investigationNotes.length, 1);
  const ctx = await admin.c.get(`/admin/disputes/${d._id}/context`);
  assert.equal(ctx.status, 200);
  assert.equal(ctx.body.booking.category, 'ac_repair');
  assert.ok(ctx.body.messages.some((m) => m.text.includes('tile') && m.from === 'customer'));
  assert.ok(
    await M.AdminAuditLog.exists({ action: 'dispute.view_context', target: d._id }),
    'private chat access is audit-logged'
  );
  const res = await admin.c.patch(`/admin/disputes/${d._id}`, {
    status: 'resolved',
    resolution: 'Technician agreed to repair the tile.',
  });
  assert.equal(res.status, 200);
  assert.ok(res.body.item.resolvedAt && res.body.item.resolvedBy);
  // The reporter sees the resolution but NEVER the internal notes.
  const mine = await cust.c.get('/disputes/mine');
  const mineItem = mine.body.items.find((x) => x._id === d._id);
  assert.equal(mineItem.status, 'resolved');
  assert.equal(mineItem.resolution, 'Technician agreed to repair the tile.');
  assert.equal(JSON.stringify(mine.body).includes('Asked both parties'), false);
  assert.equal(mineItem.investigationNotes, undefined);
  const ov = await admin.c.get('/admin/overview');
  assert.equal(ov.status, 200);
  assert.ok(ov.body.openDisputes >= 1);
});

test('admin legal acceptance views are admin-only and report status/history', async () => {
  const { cust, admin } = world;
  for (const p of ['/admin/legal/acceptances', `/admin/legal/users/${cust.user.id}`]) {
    assert.equal((await cust.c.get(p)).status, 403, p);
    assert.equal((await new Client().get(p)).status, 401, p);
  }
  await legacyUser('technician');
  const all = await admin.c.get('/admin/legal/acceptances');
  assert.equal(all.status, 200);
  assert.ok(all.body.summary.current >= 4 && all.body.summary.missing >= 1);
  const row = all.body.items.find((i) => i._id === cust.user.id);
  assert.equal(row.status, 'current');
  assert.equal(row.documents.length, 3);
  assert.ok(row.documents.every((x) => x.upToDate && x.acceptedAt));
  assert.ok(
    (await admin.c.get('/admin/legal/acceptances?status=missing')).body.items.every(
      (i) => i.status === 'missing'
    )
  );
  assert.ok(
    (await admin.c.get('/admin/legal/acceptances?role=technician')).body.items.every(
      (i) => i.role === 'technician'
    )
  );
  const hist = await admin.c.get(`/admin/legal/users/${cust.user.id}`);
  assert.equal(hist.status, 200);
  assert.equal(hist.body.history.length, 3);
  assert.equal((await admin.c.get('/admin/legal/users/not-an-id')).status, 400);
  assert.equal(JSON.stringify(all.body).includes('passwordHash'), false);
});
