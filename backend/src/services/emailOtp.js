import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { EmailOtpChallenge } from '../models/index.js';

const OTP_TTL = 5 * 60 * 1000;
const LOCK_MS = 10 * 60 * 1000;
const error = (status, publicMessage) =>
  Object.assign(new Error(publicMessage), { status, publicMessage });
const hash = (x) =>
  crypto
    .createHmac('sha256', process.env.OTP_HASH_SECRET || process.env.JWT_SECRET)
    .update(x)
    .digest('hex');
const token = () => crypto.randomBytes(32).toString('hex');
const otp = () => crypto.randomInt(0, 1000000).toString().padStart(6, '0');
// .env values often carry stray spaces or quotes; Google shows App Passwords as "abcd efgh ijkl mnop".
const env = (k) => String(process.env[k] ?? '').trim().replace(/^["']|["']$/g, '');
// Local testing only: DEV_LOG_OTP=true prints the code in the terminal (never allowed in production, see checkSecrets).
const devLogOtp = () =>
  String(process.env.DEV_LOG_OTP).toLowerCase() === 'true' && process.env.NODE_ENV !== 'production';
function transport() {
  for (const key of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'])
    if (!env(key)) throw error(503, `Email service is not configured (${key} is empty in .env)`);
  const port = Number(env('SMTP_PORT'));
  return nodemailer.createTransport({
    host: env('SMTP_HOST'),
    port,
    secure: port === 465,
    requireTLS: port === 587,
    // Fail in seconds instead of hanging when a network blocks the SMTP port.
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
    auth: { user: env('SMTP_USER'), pass: env('SMTP_PASS').replace(/\s+/g, '') },
  });
}
// Turns a technical mail error into a message that tells the site owner what to fix (no secrets are included).
function mailProblem(e) {
  if (e.publicMessage) return e.publicMessage;
  if (e.code === 'EAUTH' || e.responseCode === 535)
    return 'Email login was refused. Check SMTP_USER and the Google App Password in .env';
  if (['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'ECONNREFUSED', 'ENOTFOUND', 'EDNS'].includes(e.code))
    return 'Could not reach the email server. Check the internet connection, or try SMTP_PORT=587';
  return 'Could not send email. Check SMTP configuration';
}
// "UstaadBid <me@gmail.com>" looks more trustworthy to Gmail than a bare address.
const fromHeader = () => (env('SMTP_FROM').includes('<') ? env('SMTP_FROM') : `"UstaadBid" <${env('SMTP_FROM')}>`);
export async function sendOtpEmail(email, code) {
  const info = await transport().sendMail({
    from: fromHeader(),
    to: email,
    // The code in the subject makes every mail unique, so Gmail does not hide it inside an older conversation.
    subject: `${code} is your UstaadBid verification code`,
    text: `Your UstaadBid verification code is ${code}. It expires in 5 minutes. Do not share it.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:28px;border:1px solid #e3ece8;border-radius:14px"><h2 style="margin:0 0 6px;color:#0f2a2e">UstaadBid</h2><p style="color:#4b6366">Use this code to finish signing in:</p><p style="font-size:34px;letter-spacing:8px;font-weight:700;color:#0b8f7a;margin:14px 0">${code}</p><p style="color:#6b7e7d;font-size:13px">It expires in 5 minutes. UstaadBid will never ask you to share this code.</p></div>`,
  });
  // Proof in the terminal of what the mail server answered (accepted = Gmail took the mail).
  
  return info;
}
// Called once at start-up: tells the owner right away whether the SMTP settings work.
export async function verifyEmailSetup() {
  try {
    await transport().verify();
    return `Email (SMTP) OK: logged in as ${env('SMTP_USER')}`;
  } catch (e) {
    return `Email (SMTP) NOT working: ${e.publicMessage || mailProblem(e)} [${e.code || ''} ${e.message}]`;
  }
}
export async function issueEmailChallenge({ email, purpose, pending, userId }) {
  const now = new Date();
  const locked = await EmailOtpChallenge.findOne({ email, lockedUntil: { $gt: now } });
  if (locked) throw error(429, 'Too many wrong codes. Try again after 10 minutes');
  const recent = await EmailOtpChallenge.findOne({
    email,
    lastSentAt: { $gt: new Date(Date.now() - 60_000) },
  });
  if (recent) throw error(429, 'Please wait 60 seconds before requesting another code');
  const code = otp(),
    raw = token();
  const doc = await EmailOtpChallenge.create({
    tokenHash: hash(raw),
    email,
    purpose,
    pending,
    userId,
    codeHash: hash(code),
    expiresAt: new Date(Date.now() + OTP_TTL),
    lastSentAt: now,
  });
  if (devLogOtp()) console.log(`[DEV_LOG_OTP] code for ${email}: ${code}`);
  try {
    await sendOtpEmail(email, code);
  } catch (e) {
    console.error('Email error:', e.code || '', e.responseCode || '', e.message);
    // With DEV_LOG_OTP the code is already in the terminal, so local testing can go on without working email.
    if (!devLogOtp()) {
      await EmailOtpChallenge.deleteOne({ _id: doc._id });
      throw error(503, mailProblem(e));
    }
  }
  return raw;
}
export async function verifyEmailChallenge(raw, code) {
  const now = new Date();
  const doc = await EmailOtpChallenge.findOne({ tokenHash: hash(raw) }).select('+codeHash');
  if (!doc || doc.usedAt) throw error(401, 'Invalid or already used verification request');
  if (doc.lockedUntil && doc.lockedUntil > now)
    throw error(429, 'Too many wrong codes. Try again after 10 minutes');
  if (doc.expiresAt <= now) throw error(401, 'Code expired. Request a new code');
  const valid = crypto.timingSafeEqual(
    Buffer.from(hash(code), 'hex'),
    Buffer.from(doc.codeHash, 'hex')
  );
  if (!valid) {
    const updated = await EmailOtpChallenge.findOneAndUpdate(
      { _id: doc._id, usedAt: null, failedAttempts: { $lt: 6 } },
      { $inc: { failedAttempts: 1 } },
      { new: true }
    );
    if (!updated) throw error(429, 'Too many wrong codes. Request a new code after 10 minutes');
    if (updated.failedAttempts >= 6) {
      await EmailOtpChallenge.updateMany(
        { email: doc.email, usedAt: null },
        { $set: { lockedUntil: new Date(Date.now() + LOCK_MS) } }
      );
      throw error(429, 'Six incorrect codes. Login blocked for 10 minutes');
    }
    throw error(401, `Incorrect code. ${6 - updated.failedAttempts} attempts remaining`);
  }
  const consumed = await EmailOtpChallenge.findOneAndUpdate(
    { _id: doc._id, usedAt: null, failedAttempts: { $lt: 6 } },
    { $set: { usedAt: now } },
    { new: true }
  );
  if (!consumed) throw error(401, 'Code already used or locked');
  return { purpose: doc.purpose, email: doc.email, pending: doc.pending, userId: doc.userId };
}
export async function resendEmailChallenge(raw) {
  const doc = await EmailOtpChallenge.findOne({ tokenHash: hash(raw) });
  if (!doc || doc.usedAt || doc.expiresAt < new Date())
    throw error(401, 'Verification request expired. Start again');
  if (doc.lockedUntil && doc.lockedUntil > new Date())
    throw error(429, 'Login blocked for 10 minutes');
  if (Date.now() - new Date(doc.lastSentAt).getTime() < 60_000)
    throw error(429, 'Wait 60 seconds before resending');
  const code = otp();
  const updated = await EmailOtpChallenge.findOneAndUpdate(
    { _id: doc._id, usedAt: null, lockedUntil: { $not: { $gt: new Date() } } },
    {
      $set: {
        codeHash: hash(code),
        expiresAt: new Date(Date.now() + OTP_TTL),
        lastSentAt: new Date(),
      },
    },
    { new: true }
  );
  if (!updated) throw error(429, 'Verification temporarily blocked');
  if (devLogOtp()) console.log(`[DEV_LOG_OTP] code for ${doc.email}: ${code}`);
  try {
    await sendOtpEmail(doc.email, code);
  } catch (e) {
    console.error('Email error:', e.code || '', e.responseCode || '', e.message);
    if (!devLogOtp()) throw error(503, mailProblem(e));
  }
}
