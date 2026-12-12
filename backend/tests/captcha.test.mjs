// Captcha on login / register, through the real routes (needs TEST_MONGO_URI like the other tests).
import { test, assert, Client, email, PASSWORD, CUSTOMER_DOCS, ADDRESS } from './helpers.mjs';
import { createCaptcha } from '../src/services/captcha.js';

const reg = (extra = {}) => ({
  name: 'Captcha Tester',
  email: email('cap'),
  password: PASSWORD,
  role: 'customer',
  acceptedDocuments: CUSTOMER_DOCS,
  address: ADDRESS,
  ...extra,
});

test('captcha: register and login are refused without a valid captcha, accepted with one', async () => {
  process.env.CAPTCHA_ENABLED = 'true';
  try {
    const c = new Client();
    const pic = await c.get('/auth/captcha');
    assert.equal(pic.status, 200);
    assert.equal(pic.body.enabled, true);
    assert.match(pic.body.image, /^data:image\/svg\+xml;base64,/);

    const none = await c.post('/auth/register', reg());
    assert.equal(none.status, 400);
    assert.equal(none.body.code, 'CAPTCHA_FAILED');
    assert.equal((await c.post('/auth/login', { email: 'a@b.com', password: 'x' })).status, 400);

    const bad = createCaptcha();
    const wrong = await c.post('/auth/register', reg({ captchaToken: bad.token, captchaAnswer: 'ZZZZZ' }));
    assert.equal(wrong.body.code, 'CAPTCHA_FAILED');
    // Same picture cannot be tried again, even with the right answer.
    const again = await c.post('/auth/register', reg({ captchaToken: bad.token, captchaAnswer: bad.answer }));
    assert.equal(again.body.code, 'CAPTCHA_FAILED');

    const good = createCaptcha();
    const ok = await c.post('/auth/register', reg({ captchaToken: good.token, captchaAnswer: good.answer }));
    assert.equal(ok.status, 202);
    assert.ok(ok.body.challengeToken);
    // And a solved captcha cannot be replayed on login.
    const replay = await c.post('/auth/login', { email: 'a@b.com', password: 'x', captchaToken: good.token, captchaAnswer: good.answer });
    assert.equal(replay.body.code, 'CAPTCHA_FAILED');
  } finally {
    process.env.CAPTCHA_ENABLED = 'false';
  }
});

test('captcha: GET /auth/captcha reports disabled when switched off', async () => {
  process.env.CAPTCHA_ENABLED = 'false';
  const r = await new Client().get('/auth/captcha');
  assert.equal(r.body.enabled, false);
});
