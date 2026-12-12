// Self-hosted CAPTCHA (no third-party account or keys needed).
//
// How it works
//  - GET /api/auth/captcha returns an SVG picture of 5 distorted characters plus a signed token.
//  - The token carries only an id, an expiry and an HMAC of (id + correct answer). The answer itself is never sent
//    to the browser, and nothing needs to be stored to issue a captcha.
//  - On login / register the browser sends the token and what the person typed. We recompute the HMAC (timing-safe
//    compare). Every captcha id can be tried ONCE (stored in CaptchaUse with a TTL), so a bot cannot retry the
//    same picture or replay a solved one.
//
// Turn off only for local debugging: CAPTCHA_ENABLED=false (never in production; see checkSecrets).
import crypto from 'node:crypto';
import { CaptchaUse } from '../models/index.js';

export const CAPTCHA_TTL_MS = 5 * 60 * 1000;
// No 0/O, 1/I/L: easier for real people to read.
const CHARSET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LENGTH = 5;

export const captchaEnabled = (env = process.env) =>
  String(env.CAPTCHA_ENABLED ?? 'true').toLowerCase() !== 'false';

const secret = () =>
  crypto
    .createHmac('sha256', process.env.OTP_HASH_SECRET || process.env.JWT_SECRET || 'dev-only')
    .update('ustadgee-captcha-v1')
    .digest();

const b64 = (b) => Buffer.from(b).toString('base64url');
const sign = (data) => b64(crypto.createHmac('sha256', secret()).update(data).digest());
const normalise = (s) =>
  String(s ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
const answerMac = (id, answer) => sign(`ans:${id}:${normalise(answer)}`);

const rnd = (n) => crypto.randomInt(n);
const pick = (s) => s[rnd(s.length)];

function renderSvg(text) {
  const W = 180;
  const H = 64;
  const colors = ['#0f3d3e', '#7a1f3d', '#1d3a8a', '#5b2a86', '#8a4b08'];
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Captcha image"><rect width="100%" height="100%" fill="#f4f1ea"/>`;
  for (let i = 0; i < 7; i++)
    out += `<path d="M${rnd(W)} ${rnd(H)} Q${rnd(W)} ${rnd(H)} ${rnd(W)} ${rnd(H)}" stroke="${pick(colors)}" stroke-opacity="0.45" stroke-width="${1 + rnd(2)}" fill="none"/>`;
  [...text].forEach((ch, i) => {
    const x = 18 + i * 31 + rnd(6);
    const y = 42 + rnd(10);
    const rot = rnd(41) - 20;
    const size = 30 + rnd(8);
    out += `<text x="${x}" y="${y}" font-family="Verdana, Arial, sans-serif" font-weight="700" font-size="${size}" fill="${pick(colors)}" transform="rotate(${rot} ${x} ${y})">${ch}</text>`;
  });
  for (let i = 0; i < 5; i++)
    out += `<line x1="${rnd(W)}" y1="${rnd(H)}" x2="${rnd(W)}" y2="${rnd(H)}" stroke="${pick(colors)}" stroke-opacity="0.55" stroke-width="1.5"/>`;
  for (let i = 0; i < 40; i++)
    out += `<circle cx="${rnd(W)}" cy="${rnd(H)}" r="${1 + rnd(2)}" fill="${pick(colors)}" fill-opacity="0.35"/>`;
  return out + '</svg>';
}

export function createCaptcha(now = Date.now()) {
  const answer = Array.from({ length: LENGTH }, () => pick(CHARSET)).join('');
  const id = crypto.randomBytes(12).toString('base64url');
  const exp = now + CAPTCHA_TTL_MS;
  const body = `${id}.${exp}.${answerMac(id, answer)}`;
  return { token: `${body}.${sign(body)}`, svg: renderSvg(answer), answer, expiresInSeconds: CAPTCHA_TTL_MS / 1000 };
}

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Returns { ok: true } or { ok: false, reason }. `consume(id, expiresAt)` must return false when this id was already used.
export async function verifyCaptcha(token, answer, { now = Date.now(), consume = defaultConsume } = {}) {
  if (typeof token !== 'string' || typeof answer !== 'string' || token.length > 300 || answer.length > 20)
    return { ok: false, reason: 'missing' };
  const parts = token.split('.');
  if (parts.length !== 4) return { ok: false, reason: 'invalid' };
  const [id, exp, mac, sig] = parts;
  if (!safeEqual(sig, sign(`${id}.${exp}.${mac}`))) return { ok: false, reason: 'invalid' };
  const expiresAt = Number(exp);
  if (!Number.isFinite(expiresAt) || expiresAt < now) return { ok: false, reason: 'expired' };
  // Consume first: a captcha gets exactly one attempt, right or wrong.
  if (!(await consume(id, new Date(expiresAt + 60 * 1000)))) return { ok: false, reason: 'used' };
  return safeEqual(mac, answerMac(id, answer)) ? { ok: true } : { ok: false, reason: 'wrong' };
}

async function defaultConsume(id, expiresAt) {
  try {
    await CaptchaUse.create({ captchaId: id, expiresAt });
    return true;
  } catch (e) {
    if (e.code === 11000) return false;
    throw e;
  }
}

// Express middleware: put in front of the routes that must be bot-protected.
export async function requireCaptcha(req, res, next) {
  if (!captchaEnabled()) return next();
  const r = await verifyCaptcha(req.body?.captchaToken, req.body?.captchaAnswer);
  if (r.ok) return next();
  const msg =
    r.reason === 'wrong'
      ? 'The captcha text was incorrect. Please try the new image.'
      : r.reason === 'missing'
        ? 'Please complete the captcha.'
        : 'The captcha expired. Please try the new image.';
  res.status(400).json({ error: msg, code: 'CAPTCHA_FAILED' });
}
