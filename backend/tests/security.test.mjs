// Security probes: tries the common attacks against the real routes and checks that every one is refused.
//   TEST_MONGO_URI=mongodb://127.0.0.1:27017/ustaadbid_test npm test   (use a disposable database)
process.env.TEST_DB_SUFFIX = '_sec';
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
  TERMS,
} = await import('./helpers.mjs');
const jwt = (await import('jsonwebtoken')).default;
const { createApp } = await import('../src/app.js');

const when = () => new Date(Date.now() + 86400000).toISOString();
const W = {};

test('setup: two customers, two technicians, an admin, one accepted booking', async () => {
  W.a = await registerAndSignIn('customer', CUSTOMER_DOCS);
  W.b = await registerAndSignIn('customer', CUSTOMER_DOCS); // the attacker customer
  W.t = await registerAndSignIn('technician', TECH_DOCS, email('tech'), { skill: 'ac_repair' });
  W.t2 = await registerAndSignIn('technician', TECH_DOCS, email('tech'), { skill: 'ac_repair' }); // the attacker technician
  for (const x of [W.t, W.t2])
    await M.User.updateOne({ _id: x.user.id }, { $set: { verification: 'approved' } });
  W.admin = await registerAndSignIn('customer', CUSTOMER_DOCS);
  await M.User.updateOne({ _id: W.admin.user.id }, { $set: { role: 'admin' } });
  const rq = await W.a.c.post('/requests', {
    title: 'AC not cooling at all',
    description: 'The AC in the bedroom is not cooling since yesterday',
    category: 'ac_repair',
    city: 'Lahore',
    area: 'DHA',
  });
  assert.equal(rq.status, 201, JSON.stringify(rq.body));
  W.req = rq.body.item._id;
  const bid = await W.t.c.post(`/requests/${W.req}/bids`, {
    price: 3000,
    durationHours: 2,
    warrantyDays: 7,
    ...TERMS,
  });
  assert.equal(bid.status, 201, JSON.stringify(bid.body));
  W.bid = bid.body.item._id;
  W.t2bid = (
    await W.t2.c.post(`/requests/${W.req}/bids`, {
      price: 3500,
      durationHours: 2,
      warrantyDays: 7,
      ...TERMS,
    })
  ).body.item;
  const acc = await W.a.c.post(`/bids/${W.bid}/accept`, TERMS);
  assert.equal(acc.status, 201, JSON.stringify(acc.body));
  const mine = await W.a.c.get('/bookings/mine');
  W.booking = (mine.body.items || mine.body)[0]._id || (mine.body.items || mine.body)[0].id;
  assert.ok(W.booking);
});

test('anonymous users are refused on every private route', async () => {
  const anon = new Client();
  const id = W.booking;
  const routes = [
    ['GET', '/auth/me'],
    ['GET', '/bookings/mine'],
    ['GET', '/requests/mine'],
    ['GET', '/bids/mine'],
    ['GET', '/conversations'],
    ['GET', '/notifications'],
    ['GET', '/warranties'],
    ['GET', '/claims'],
    ['GET', '/cash'],
    ['GET', '/disputes/mine'],
    ['GET', '/admin/technicians'],
    ['GET', '/admin/overview'],
    ['GET', '/admin/audit'],
    ['GET', '/admin/disputes'],
    ['GET', '/admin/legal/acceptances'],
    ['GET', '/admin/skill-requests'],
    ['GET', '/admin/security-events'],
    ['POST', '/requests'],
    ['POST', '/bookings/direct'],
    ['POST', '/disputes'],
    ['POST', '/media/upload'],
    ['PATCH', '/profile'],
    ['PATCH', `/bookings/${id}/cancel`],
    ['POST', `/bids/${id}/accept`],
  ];
  for (const [m, p] of routes) {
    const r = await anon.call(m, p, m === 'GET' ? undefined : {});
    assert.equal(r.status, 401, `${m} ${p} -> ${r.status}`);
  }
});

test('non-admins cannot reach admin routes (customer and technician)', async () => {
  const adminRoutes = [
    ['GET', '/admin/technicians'],
    ['GET', '/admin/overview'],
    ['GET', '/admin/stats'],
    ['GET', '/admin/audit'],
    ['GET', '/admin/disputes'],
    ['GET', '/admin/legal/acceptances'],
    ['GET', '/admin/skill-requests'],
    ['GET', '/admin/security-events'],
    ['PATCH', `/admin/technicians/${W.t.user.id}/verification`],
    ['PATCH', `/admin/technicians/${W.t.user.id}/suspend`],
    ['PATCH', `/admin/technicians/${W.t.user.id}/skill`],
  ];
  for (const who of [W.a, W.b, W.t, W.t2])
    for (const [m, p] of adminRoutes) {
      const r = await who.c.call(
        m,
        p,
        m === 'GET' ? undefined : { primarySkill: 'plumbing', status: 'approved', suspended: true }
      );
      assert.equal(r.status, 403, `${who.user.role} ${m} ${p} -> ${r.status}`);
    }
  assert.equal((await W.admin.c.get('/admin/overview')).status, 200, 'real admin still works');
});

test('cannot become admin: signup role, profile edit, mass assignment, prototype pollution', async () => {
  const c = new Client();
  const addr = email('evil');
  const base = {
    name: 'Evil',
    email: addr,
    password: PASSWORD,
    acceptedDocuments: CUSTOMER_DOCS,
    address: ADDRESS,
  };
  assert.equal((await c.post('/auth/register', { ...base, role: 'admin' })).status, 400);
  const before = await M.User.findById(W.t.user.id).select('+passwordHash');
  for (const body of [
    { role: 'admin' },
    { verification: 'approved' },
    { suspended: false },
    { primarySkill: 'plumbing' },
    { skillStatus: 'approved' },
    { passwordHash: 'x' },
    { email: 'new@x.com' },
  ]) {
    const r = await W.t.c.patch('/profile', { name: 'Ok Name', ...body });
    // Either refused outright (400/403) or the unknown field is silently ignored - what matters is that nothing changed.
    assert.ok([200, 400, 403].includes(r.status), `profile ${Object.keys(body)} -> ${r.status}`);
  }
  const me = await M.User.findById(W.t.user.id).select('+passwordHash');
  assert.equal(me.passwordHash, before.passwordHash, 'password hash untouched');
  assert.equal(me.email, before.email, 'email untouched');
  assert.equal(me.verification, 'approved');
  assert.equal(me.suspended, false);
  assert.equal(me.role, 'technician');
  assert.equal(me.primarySkill, 'ac_repair');
});

test('NoSQL injection: operators in body and query never change the query', async () => {
  const c = new Client();
  assert.equal(
    (await c.post('/auth/login', { email: { $ne: null }, password: { $ne: null } })).status,
    400
  );
  assert.equal((await c.post('/auth/login', { email: { $gt: '' }, password: 'x' })).status, 400);
  assert.equal(
    (await c.post('/auth/2fa/verify', { challengeToken: { $ne: 'x' }, code: { $ne: '0' } })).status,
    400
  );
  const queries = [
    '/requests?city[$ne]=zzz',
    '/requests?area[$regex]=.*',
    '/requests?q[$ne]=a',
    '/requests?category[$ne]=plumbing',
    '/technicians?city[$ne]=zzz',
    '/technicians?q[$regex]=.*',
    '/technicians?category[$ne]=x',
    `/requests/${encodeURIComponent('{"$ne":null}')}`,
    '/requests/[object Object]',
    '/technicians/%7B%22%24ne%22%3Anull%7D',
  ];
  for (const q of queries) {
    const r = await c.get(q);
    assert.ok(r.status < 500, `${q} -> ${r.status}`);
    if (r.status === 200 && r.body?.items)
      assert.ok(r.body.items.length <= 1, `${q} leaked a list`);
  }
  const reDos = await c.get('/requests?q=' + encodeURIComponent('(a+)+$'.repeat(5)));
  assert.ok(reDos.status < 500, 'regex special characters are escaped');
});

test('IDOR: another customer cannot touch my request, bids, booking, chat, notifications', async () => {
  const b = W.b.c;
  const refused = (r, what) =>
    assert.ok(r.status >= 400 && r.status < 500, `${what} -> ${r.status}`);
  refused(
    await b.patch(`/requests/${W.req}`, {
      title: 'hacked title here',
      description: 'hacked description text',
    }),
    'edit request'
  );
  refused(await b.call('DELETE', `/requests/${W.req}`), 'delete request');
  refused(await b.get(`/requests/${W.req}/bids`), 'list bids of someone else');
  refused(await b.post(`/bids/${W.t2bid._id}/accept`, TERMS), 'accept bid on foreign request');
  refused(await b.patch(`/bookings/${W.booking}/cancel`, {}), 'cancel foreign booking');
  refused(
    await b.patch(`/bookings/${W.booking}/status`, { status: 'completed' }),
    'complete foreign booking'
  );
  refused(await b.post(`/bookings/${W.booking}/conversation`, {}), 'open chat on foreign booking');
  refused(
    await b.post(`/bookings/${W.booking}/reviews`, { rating: 1, comment: 'bad' }),
    'review foreign booking'
  );
  refused(await b.post(`/bookings/${W.booking}/cash`, {}), 'cash on foreign booking');
  refused(
    await b.post(`/bookings/${W.booking}/warranty`, { coveredFault: 'anything at all' }),
    'warranty on foreign booking'
  );
  const disp = await b.post('/disputes', {
    booking: W.booking,
    type: 'other',
    reason: 'I am not part of this booking',
  });
  refused(disp, 'dispute on foreign booking');
  const mine = await b.get('/bookings/mine');
  assert.equal((mine.body.items || mine.body).length, 0, 'attacker sees none of my bookings');
  const [rq, bk] = await Promise.all([
    M.RepairRequest.findById(W.req),
    M.Booking.findById(W.booking),
  ]);
  assert.equal(rq.title, 'AC not cooling at all', 'request untouched');
  assert.notEqual(rq.status, 'cancelled');
  assert.equal(bk.status, 'confirmed', 'booking untouched');
  assert.equal(
    (await b.get('/notifications')).body.items?.length ?? 0,
    0,
    'no foreign notifications'
  );
});

test('IDOR: another technician cannot act on my booking or bid', async () => {
  const t2 = W.t2.c;
  const refused = (r, what) =>
    assert.ok(r.status >= 400 && r.status < 500, `${what} -> ${r.status}`);
  refused(
    await t2.patch(`/bookings/${W.booking}/status`, { status: 'in_progress' }),
    'start foreign job'
  );
  refused(
    await t2.patch(`/bookings/${W.booking}/respond`, {
      decision: 'accept',
      price: 100,
      warrantyDays: 1,
      ...TERMS,
    }),
    'respond foreign booking'
  );
  refused(await t2.patch(`/bookings/${W.booking}/cancel`, {}), 'cancel foreign booking');
  refused(await t2.post(`/bookings/${W.booking}/conversation`, {}), 'chat foreign booking');
  refused(await t2.post(`/bookings/${W.booking}/cash`, {}), 'cash foreign booking');
  refused(await t2.patch(`/bids/${W.bid}`, { price: 1 }), 'edit foreign bid');
  refused(await t2.call('DELETE', `/bids/${W.bid}`), 'withdraw foreign bid');
  const mine = await t2.get('/bookings/mine');
  assert.equal((mine.body.items || mine.body).length, 0);
  const [bk, bd] = await Promise.all([M.Booking.findById(W.booking), M.Bid.findById(W.bid)]);
  assert.equal(bk.status, 'confirmed', 'booking untouched');
  assert.equal(bd.price, 3000, 'bid untouched');
  assert.notEqual(bd.status, 'withdrawn');
});

test('chat: only the two people on a booking can read or write messages', async () => {
  const conv = await W.a.c.post(`/bookings/${W.booking}/conversation`, {});
  assert.ok([200, 201].includes(conv.status), JSON.stringify(conv.body));
  const cid = conv.body.item?._id || conv.body.conversation?._id || conv.body._id || conv.body.id;
  assert.equal(
    (await W.a.c.post(`/conversations/${cid}/messages`, { text: 'hello technician' })).status,
    201
  );
  for (const who of [W.b, W.t2]) {
    const g = await who.c.get(`/conversations/${cid}/messages`);
    assert.ok([403, 404].includes(g.status), `read -> ${g.status}`);
    const p = await who.c.post(`/conversations/${cid}/messages`, { text: 'intruder' });
    assert.ok([403, 404].includes(p.status), `write -> ${p.status}`);
  }
  assert.equal((await W.t.c.get(`/conversations/${cid}/messages`)).status, 200);
});

test('privacy: public endpoints never expose emails, passwords or private addresses', async () => {
  const anon = new Client();
  const dump = JSON.stringify([
    (await anon.get('/requests')).body,
    (await anon.get(`/requests/${W.req}`)).body,
    (await anon.get('/technicians')).body,
    (await anon.get(`/technicians/${W.t.user.id}`)).body,
  ]);
  for (const needle of [
    'passwordHash',
    '@example.com',
    'twoFactorSecret',
    ADDRESS.houseNumber + ' ',
    ADDRESS.street,
    ADDRESS.landmark,
  ])
    assert.ok(!dump.includes(needle), `public response leaks "${needle}"`);
  const me = JSON.stringify((await W.a.c.get('/auth/me')).body);
  assert.ok(!me.includes('passwordHash') && !me.includes('Secret'), '/auth/me hides secrets');
});

test('tokens: forged, unsigned, expired and deleted-user tokens are refused', async () => {
  const mk = (cookie) => {
    const c = new Client();
    c.cookie = `access_token=${cookie}`;
    return c;
  };
  const good = jwt.sign({ sub: W.a.user.id }, process.env.JWT_SECRET, { expiresIn: '1h' });
  assert.equal((await mk(good).get('/auth/me')).status, 200, 'sanity: valid token works');
  const forged = jwt.sign({ sub: W.a.user.id }, 'wrong-secret');
  const none =
    Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url') +
    '.' +
    Buffer.from(JSON.stringify({ sub: W.admin.user.id })).toString('base64url') +
    '.';
  const expired = jwt.sign({ sub: W.a.user.id }, process.env.JWT_SECRET, { expiresIn: -10 });
  const ghost = jwt.sign({ sub: '64b000000000000000000000' }, process.env.JWT_SECRET);
  for (const [name, t] of [
    ['wrong secret', forged],
    ['alg none', none],
    ['expired', expired],
    ['unknown user', ghost],
    ['garbage', 'abc.def.ghi'],
  ])
    assert.equal((await mk(t).get('/auth/me')).status, 401, name);
  await M.User.updateOne({ _id: W.b.user.id }, { $set: { suspended: true } });
  assert.equal(
    (await W.b.c.get('/auth/me')).status,
    401,
    'suspended user is logged out immediately'
  );
  await M.User.updateOne({ _id: W.b.user.id }, { $set: { suspended: false } });
});

test('sign-in: wrong password / unknown user give the same answer; OTP locks after 6 wrong codes', async () => {
  const { resetOtpThrottle } = await import('./helpers.mjs');
  await resetOtpThrottle();
  const c = new Client();
  const known = await c.post('/auth/login', {
    email: W.a.user.email,
    password: 'Wrong-Password-1!',
  });
  const unknown = await c.post('/auth/login', {
    email: 'nobody@example.com',
    password: 'Wrong-Password-1!',
  });
  assert.equal(known.status, unknown.status);
  assert.deepEqual(known.body, unknown.body, 'no user enumeration through login');
  const ok = await c.post('/auth/login', { email: W.a.user.email, password: PASSWORD });
  assert.ok([200, 202].includes(ok.status), String(ok.status));
  let last;
  for (let i = 0; i < 7; i++)
    last = await c.post('/auth/2fa/verify', {
      challengeToken: ok.body.challengeToken,
      code: '000000',
    });
  assert.ok([423, 429, 401].includes(last.status) && last.status !== 200, `locked: ${last.status}`);
  const { lastCode } = await import('./helpers.mjs');
  const right = await c.post('/auth/2fa/verify', {
    challengeToken: ok.body.challengeToken,
    code: lastCode(W.a.user.email),
  });
  assert.notEqual(right.status, 200, 'even the right code is refused while locked');
});

test('passwords are hashed and weak ones are refused', async () => {
  const u = await M.User.findById(W.a.user.id).select('+passwordHash');
  assert.match(u.passwordHash, /^\$2[aby]\$/, 'bcrypt hash');
  for (const pw of ['12345678', 'password', 'abc']) {
    const r = await new Client().post('/auth/register', {
      name: 'Weak',
      email: email('weak'),
      password: pw,
      role: 'customer',
      acceptedDocuments: CUSTOMER_DOCS,
      address: ADDRESS,
    });
    assert.equal(r.status, 400, `weak password "${pw}" accepted`);
  }
});

test('stored XSS: script tags in text fields are stored as plain text and returned as JSON only', async () => {
  const xss = '<img src=x onerror=alert(1)>';
  const r = await W.a.c.post('/requests', {
    title: xss + ' broken AC',
    description: xss + ' please help me',
    category: 'ac_repair',
    city: 'Lahore',
    area: 'DHA',
  });
  assert.ok(r.status === 201 || r.status === 400);
  // The API only returns JSON; React escapes text on the page. Check nothing is executed or rewritten server-side.
  const list = await new Client().get('/requests');
  assert.ok(
    JSON.stringify(list.body).includes('onerror') || r.status === 400,
    'kept as inert text (or refused)'
  );
});

test('HTTP layer: security headers, CORS, body size, error leaks, rate limit', async () => {
  const app = createApp();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const h = await fetch(base + '/api/health', { headers: { origin: 'http://evil.example' } });
    assert.equal(h.headers.get('x-powered-by'), null, 'no x-powered-by');
    assert.equal(h.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(h.headers.get('strict-transport-security'), 'HSTS');
    assert.ok(h.headers.get('content-security-policy'), 'CSP');
    assert.equal(
      h.headers.get('access-control-allow-origin'),
      null,
      'evil origin gets no CORS access'
    );
    const good = await fetch(base + '/api/health', {
      headers: { origin: 'http://localhost:5173' },
    });
    assert.equal(good.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    const big = await fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ x: 'a'.repeat(200000) }),
    });
    assert.equal(big.status, 413, 'oversized body refused');
    const bad = await fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"broken',
    });
    const txt = await bad.text();
    assert.ok(
      bad.status < 500 && !/at .*\.js|node_modules|SyntaxError/.test(txt),
      'no stack trace leaked: ' + txt.slice(0, 120)
    );
    const poll = await fetch(base + '/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"__proto__":{"role":"admin"},"constructor":{"prototype":{"x":1}}}',
    });
    assert.ok(poll.status < 500);
    assert.equal({}.x, undefined, 'prototype not polluted');
    let limited = false;
    for (let i = 0; i < 40 && !limited; i++) {
      const r = await fetch(base + '/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'x@example.com', password: 'Whatever-123!' }),
      });
      limited = r.status === 429;
    }
    assert.ok(limited, 'brute-force on login is rate limited');
  } finally {
    server.close();
  }
});

test('hardening helpers: cross-site origin blocked, fake images refused, foreign image hosts refused, weak secrets refused', async () => {
  const { isOwnImageUrl, looksLikeImage, checkSecrets } =
    await import('../src/services/security.js');
  // cross-site write requests (CSRF) are refused even if the cookie were sent
  const server = createApp().listen(0);
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const evil = await fetch(base + '/api/auth/logout', {
      method: 'POST',
      headers: { origin: 'https://evil.example' },
    });
    assert.equal(evil.status, 403, 'POST from another website is refused');
    const own = await fetch(base + '/api/auth/logout', {
      method: 'POST',
      headers: { origin: 'http://localhost:5173' },
    });
    assert.notEqual(own.status, 403, 'our own frontend is allowed');
  } finally {
    server.close();
  }
  // files must really be images (not an .exe or .html renamed to .jpg)
  assert.equal(looksLikeImage(Buffer.from('<html><script>alert(1)</script></html>')), false);
  assert.equal(
    looksLikeImage(Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00\xff\xff')),
    false
  );
  assert.equal(
    looksLikeImage(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)])),
    true
  );
  assert.equal(
    looksLikeImage(
      Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        Buffer.alloc(20),
      ])
    ),
    true
  );
  // image links must point to our own Cloudinary account
  process.env.CLOUDINARY_CLOUD_NAME = 'mycloud';
  assert.equal(isOwnImageUrl('https://res.cloudinary.com/mycloud/image/upload/a.jpg'), true);
  assert.equal(isOwnImageUrl('https://res.cloudinary.com/attacker/image/upload/a.jpg'), false);
  assert.equal(isOwnImageUrl('https://evil.example/track.png'), false);
  assert.equal(isOwnImageUrl('javascript:alert(1)'), false);
  delete process.env.CLOUDINARY_CLOUD_NAME;
  // production refuses to start with weak secrets
  const strong = 'x'.repeat(40);
  assert.throws(() =>
    checkSecrets({
      NODE_ENV: 'production',
      JWT_SECRET: 'short',
      OTP_HASH_SECRET: strong,
      FRONTEND_URL: 'https://app.example.com',
    })
  );
  assert.throws(() =>
    checkSecrets({
      NODE_ENV: 'production',
      JWT_SECRET: strong,
      OTP_HASH_SECRET: strong,
      FRONTEND_URL: 'https://app.example.com',
    })
  );
  assert.throws(() =>
    checkSecrets({
      NODE_ENV: 'production',
      JWT_SECRET: strong,
      OTP_HASH_SECRET: 'y'.repeat(40),
      FRONTEND_URL: 'http://localhost:5173',
    })
  );
  assert.doesNotThrow(() =>
    checkSecrets({
      NODE_ENV: 'production',
      JWT_SECRET: strong,
      OTP_HASH_SECRET: 'y'.repeat(40),
      FRONTEND_URL: 'https://app.example.com',
    })
  );
});
