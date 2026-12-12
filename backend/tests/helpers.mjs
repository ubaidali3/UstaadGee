// Shared test harness. Tests must run against a THROWAWAY database:
//   TEST_MONGO_URI=mongodb://127.0.0.1:27017/ustaadbid_test npm test
// The suite refuses to run without TEST_MONGO_URI so it can never touch a real database by accident.
// Email is mocked (no SMTP needed) and nothing is sent anywhere.
import test from 'node:test';
import assert from 'node:assert/strict';

const BASE_URI = process.env.TEST_MONGO_URI;
if (!BASE_URI) {
  console.error('Set TEST_MONGO_URI to a disposable MongoDB database to run these tests.');
  process.exit(1);
}
// Each test file uses its own database name (suffix) so files can run in parallel without clobbering each other.
const SUFFIX = process.env.TEST_DB_SUFFIX || '';
const MONGO = BASE_URI.replace(/(\/[^/?]+)(\?|$)/, `$1${SUFFIX}$2`);
Object.assign(process.env, {
  MONGO_URI: MONGO,
  JWT_SECRET: 'test-jwt-secret-test-jwt-secret',
  OTP_HASH_SECRET: 'test-otp-secret',
  FRONTEND_URL: 'http://localhost:5173',
  NODE_ENV: 'test',
  SMTP_HOST: 'x',
  SMTP_PORT: '465',
  SMTP_USER: 'x',
  SMTP_PASS: 'x',
  SMTP_FROM: 'x@example.com',
  LEGAL_ENFORCE_REACCEPTANCE: 'false',
  // Existing tests sign in / register without a captcha; tests/captcha.test.mjs turns it on explicitly.
  CAPTCHA_ENABLED: 'false',
});

const [
  { default: express },
  { default: cookieParser },
  { default: mongoose },
  { default: nodemailer },
] = await Promise.all([
  import('express'),
  import('cookie-parser'),
  import('mongoose'),
  import('nodemailer'),
]);
// Capture OTP emails instead of sending them.
const outbox = [];
nodemailer.createTransport = () => ({
  sendMail: async (m) => {
    outbox.push(m);
  },
});
const lastCode = (email) =>
  [...outbox]
    .reverse()
    .find((m) => m.to === email)
    .text.match(/code is (\d{6})/)[1];

await mongoose.connect(MONGO);
await mongoose.connection.dropDatabase();
// TEST_FERRET=1: compatibility shims for FerretDB (a MongoDB-compatible stand-in used where no mongod binary is available).
// Never needed against real MongoDB. FerretDB has no transactions and no findAndModify projection.
if (process.env.TEST_FERRET === '1') {
  const realStart = mongoose.startSession.bind(mongoose);
  mongoose.startSession = async (...a) => {
    const sess = await realStart(...a);
    sess.withTransaction = async (fn) => fn(sess);
    return sess;
  };
  const { Collection } = await import('mongodb');
  const orig = Collection.prototype.findOneAndUpdate;
  Collection.prototype.findOneAndUpdate = function (f, u, o = {}) {
    const { projection, ...rest } = o;
    return orig.call(this, f, u, rest);
  };
}

const M = await import('../src/models/index.js');
if (process.env.TEST_FERRET === '1') {
  // FerretDB cannot run pipeline-style updates; emulate the one used when a bid is accepted (accepted bid -> 'accepted', others -> 'closed').
  const um = M.Bid.updateMany.bind(M.Bid);
  M.Bid.updateMany = async (filter, update, opts) => {
    if (!Array.isArray(update)) return um(filter, update, opts);
    const id = update[0].$set.status.$cond[0].$eq[1];
    await um({ ...filter, _id: id }, { $set: { status: 'accepted' } }, opts);
    return um({ ...filter, _id: { $ne: id } }, { $set: { status: 'closed' } }, opts);
  };
  // FerretDB has no $avg: emulate the per-technician rating aggregation used by GET /technicians.
  M.Review.aggregate = async (pipe) => {
    const ids = pipe[0].$match.technician.$in;
    const rows = await M.Review.find({ technician: { $in: ids } }).lean();
    const g = new Map();
    for (const r of rows) {
      const k = String(r.technician);
      const x = g.get(k) || { _id: r.technician, sum: 0, count: 0 };
      x.sum += r.rating;
      x.count++;
      g.set(k, x);
    }
    return [...g.values()].map((x) => ({ _id: x._id, avg: x.sum / x.count, count: x.count }));
  };
}
const { default: api } = await import('../src/routes/api.js');
const { LEGAL_DOCUMENTS } = await import('../src/config/legal.js');
const { SERVICE_TERMS_VERSION } = await import('../src/services/legal.js');
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api', api);
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}/api`;
test.after(async () => {
  server.close();
  await mongoose.disconnect();
});

class Client {
  cookie = '';
  async call(method, path, body) {
    const res = await fetch(base + path, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(this.cookie ? { cookie: this.cookie } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const sc = res.headers.get('set-cookie');
    if (sc) this.cookie = sc.split(';')[0];
    let json = null;
    try {
      json = await res.json();
    } catch {}
    return { status: res.status, body: json };
  }
  get = (p) => this.call('GET', p);
  post = (p, b) => this.call('POST', p, b || {});
  patch = (p, b) => this.call('PATCH', p, b || {});
}
export { test, assert, mongoose, M, Client, LEGAL_DOCUMENTS, SERVICE_TERMS_VERSION, lastCode };
export const docs = (...types) =>
  types.map((type) => ({ type, version: LEGAL_DOCUMENTS[type].version }));
export const CUSTOMER_DOCS = docs('terms', 'customer_agreement', 'privacy');
export const TECH_DOCS = docs('terms', 'technician_agreement', 'privacy');
export const PASSWORD = 'Str0ng-Passw0rd!!';
let n = 0;
export const email = (p) => `${p}${++n}@example.com`;

export const ADDRESS = {
  country: 'Pakistan',
  province: 'Punjab',
  city: 'Lahore',
  area: 'DHA',
  street: 'Main Boulevard',
  houseNumber: '12-B',
  landmark: 'Near Packages Mall',
  postalCode: '54000',
};
// extra: { skill, address } (technicians get a fixed primary skill, default ac_repair)
export async function registerAndSignIn(role, acceptedDocuments, addr = email(role), extra = {}) {
  const c = new Client();
  const reg = await c.post('/auth/register', {
    name: `Test ${role}`,
    email: addr,
    password: PASSWORD,
    role,
    acceptedDocuments,
    address: extra.address || ADDRESS,
    ...(role === 'technician' ? { primarySkill: extra.skill || 'ac_repair' } : {}),
  });
  assert.equal(reg.status, 202, JSON.stringify(reg.body));
  const ver = await c.post('/auth/2fa/verify', {
    challengeToken: reg.body.challengeToken,
    code: lastCode(addr),
  });
  assert.equal(ver.status, 200, JSON.stringify(ver.body));
  return { c, user: ver.body.user };
}
// A pre-existing account (created before the legal system): no acceptance records.
export async function legacyUser(role) {
  const addr = email('legacy' + role);
  const bcrypt = (await import('bcryptjs')).default;
  const u = await M.User.create({
    name: `Legacy ${role}`,
    email: addr,
    passwordHash: await bcrypt.hash(PASSWORD, 4),
    role,
    verification: 'approved',
  });
  const c = new Client();
  const l = await c.post('/auth/login', { email: addr, password: PASSWORD });
  await new Promise((r) => setTimeout(r, 0));
  const v = await c.post('/auth/2fa/verify', {
    challengeToken: l.body.challengeToken,
    code: lastCode(addr),
  });
  assert.equal(v.status, 200);
  return { c, user: u };
}
export const resetOtpThrottle = () => M.EmailOtpChallenge.deleteMany({});
export const TERMS = { serviceTermsAccepted: true, serviceTermsVersion: SERVICE_TERMS_VERSION };
