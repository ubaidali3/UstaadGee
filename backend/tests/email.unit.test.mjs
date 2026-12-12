// Email sending test against a throw-away fake SMTP server (no Gmail, no database).
// Needs the dev dependency `smtp-server` (npm i -D smtp-server); skipped if it is not installed.
import test from 'node:test';
import assert from 'node:assert/strict';

let SMTPServer;
try {
  ({ SMTPServer } = await import('smtp-server'));
} catch {}
const skip = !SMTPServer && 'smtp-server is not installed';
process.env.OTP_HASH_SECRET = 'unit-test-secret';
const { sendOtpEmail, verifyEmailSetup } = await import('../src/services/emailOtp.js');

function fakeSmtp(goodPass) {
  const mails = [];
  const server = new SMTPServer({
    disabledCommands: ['STARTTLS'],
    allowInsecureAuth: true,
    onAuth(a, _s, cb) {
      a.password === goodPass ? cb(null, { user: a.username }) : cb(new Error('Invalid login'));
    },
    onData(stream, _s, cb) {
      let t = '';
      stream.on('data', (c) => (t += c));
      stream.on('end', () => (mails.push(t), cb()));
    },
  });
  return new Promise((res) => server.listen(0, '127.0.0.1', () => res({ server, mails, port: server.server.address().port })));
}
const cfg = (port, pass) =>
  Object.assign(process.env, { SMTP_HOST: '127.0.0.1', SMTP_PORT: String(port), SMTP_USER: 'me@example.com', SMTP_FROM: 'me@example.com', SMTP_PASS: pass });

test('sends the code; Google-style spaced / quoted app password still works', { skip }, async () => {
  const { server, mails, port } = await fakeSmtp('abcdefghijklmnop');
  try {
    cfg(port, '"abcd efgh ijkl mnop"');
    await sendOtpEmail('person@example.com', '123456');
    assert.equal(mails.length, 1);
    assert.match(mails[0], /code is 123456/);
    assert.match(mails[0], /Subject: 123456 is your UstaadBid verification code/);
    assert.match(mails[0], /From: "?UstaadBid"? <me@example.com>/);
  } finally {
    server.close();
  }
});

test('wrong app password gives EAUTH, closed port gives a connection error', { skip }, async () => {
  const { server, port } = await fakeSmtp('right');
  try {
    cfg(port, 'wrong');
    await assert.rejects(sendOtpEmail('p@example.com', '111111'), (e) => e.code === 'EAUTH');
  } finally {
    server.close();
  }
  cfg(1, 'x');
  await assert.rejects(sendOtpEmail('p@example.com', '111111'), (e) => ['ECONNECTION', 'ESOCKET', 'ECONNREFUSED'].includes(e.code));
});

test('empty SMTP setting says which one is missing', { skip }, async () => {
  cfg(2525, 'x');
  process.env.SMTP_USER = '';
  await assert.rejects(sendOtpEmail('p@example.com', '1'), /SMTP_USER is empty/);
});

test('start-up check says OK with a good login and NOT working with a bad one', { skip }, async () => {
  const { server, port } = await fakeSmtp('goodpass');
  try {
    cfg(port, 'goodpass');
    assert.match(await verifyEmailSetup(), /^Email \(SMTP\) OK/);
    cfg(port, 'badpass');
    assert.match(await verifyEmailSetup(), /NOT working: Email login was refused/);
  } finally {
    server.close();
  }
});
