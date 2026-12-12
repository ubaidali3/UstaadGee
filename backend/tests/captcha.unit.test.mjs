// Pure unit tests for the captcha service (no database needed).
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.OTP_HASH_SECRET = 'unit-test-secret';
const { createCaptcha, verifyCaptcha, captchaEnabled, CAPTCHA_TTL_MS } = await import(
  '../src/services/captcha.js'
);
const mem = () => {
  const seen = new Set();
  return async (id) => (seen.has(id) ? false : (seen.add(id), true));
};

test('correct answer passes, case and spaces ignored', async () => {
  const c = createCaptcha();
  assert.match(c.svg, /^<svg /);
  assert.equal((await verifyCaptcha(c.token, ` ${c.answer.toLowerCase()} `, { consume: mem() })).ok, true);
});

test('wrong answer fails and the captcha cannot be retried', async () => {
  const c = createCaptcha();
  const consume = mem();
  assert.equal((await verifyCaptcha(c.token, 'AAAAA', { consume })).reason, 'wrong');
  assert.equal((await verifyCaptcha(c.token, c.answer, { consume })).reason, 'used');
});

test('a solved captcha cannot be replayed', async () => {
  const c = createCaptcha();
  const consume = mem();
  assert.equal((await verifyCaptcha(c.token, c.answer, { consume })).ok, true);
  assert.equal((await verifyCaptcha(c.token, c.answer, { consume })).reason, 'used');
});

test('expired, tampered and malformed tokens are rejected', async () => {
  const c = createCaptcha(Date.now() - CAPTCHA_TTL_MS - 1000);
  assert.equal((await verifyCaptcha(c.token, c.answer, { consume: mem() })).reason, 'expired');
  const d = createCaptcha();
  const [id, exp, mac, sig] = d.token.split('.');
  assert.equal((await verifyCaptcha(`${id}.${Number(exp) + 99999}.${mac}.${sig}`, d.answer, { consume: mem() })).reason, 'invalid');
  assert.equal((await verifyCaptcha('junk', 'x', { consume: mem() })).reason, 'invalid');
  assert.equal((await verifyCaptcha(undefined, undefined, { consume: mem() })).reason, 'missing');
  assert.equal((await verifyCaptcha({ $ne: 1 }, 'abc', { consume: mem() })).reason, 'missing');
});

test('the token never contains the answer', () => {
  const c = createCaptcha();
  assert.ok(!c.token.includes(c.answer));
  assert.ok(!c.svg.includes('captcha-answer'));
});

test('CAPTCHA_ENABLED=false switches it off, anything else keeps it on', () => {
  assert.equal(captchaEnabled({ CAPTCHA_ENABLED: 'false' }), false);
  assert.equal(captchaEnabled({}), true);
  assert.equal(captchaEnabled({ CAPTCHA_ENABLED: 'true' }), true);
});
