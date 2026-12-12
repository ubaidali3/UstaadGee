// Security helpers used by app.js and the upload / image routes.

// Origins allowed to call the API with cookies (the FRONTEND_URL list in .env).
export const allowedOrigins = () =>
  (process.env.FRONTEND_URL || '')
    .split(',')
    .map((x) => x.trim().replace(/\/$/, ''))
    .filter(Boolean);

// CSRF defence in depth (on top of the SameSite cookie): a browser always sends an Origin header on
// cross-site POST/PATCH/DELETE. If it is present and not one of our frontends, refuse the request.
export function originGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (origin && !allowedOrigins().includes(origin.replace(/\/$/, '')))
    return res.status(403).json({ error: 'Request origin not allowed' });
  next();
}

// Image URLs stored in the database must point to OUR Cloudinary account, not any website.
export function isOwnImageUrl(url) {
  if (typeof url !== 'string' || url.length > 500) return false;
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const prefix = cloud ? `https://res.cloudinary.com/${cloud}/` : 'https://res.cloudinary.com/';
  return url.startsWith(prefix);
}

// Check the real file signature (the Content-Type header sent by the client can be faked).
export function looksLikeImage(buf) {
  if (!buf || buf.length < 12) return false;
  const jpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const png = buf
    .subarray(0, 8)
    .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const webp =
    buf.subarray(0, 4).toString('latin1') === 'RIFF' &&
    buf.subarray(8, 12).toString('latin1') === 'WEBP';
  return jpeg || png || webp;
}

// Refuse to start in production with weak or missing secrets.
export function checkSecrets(env = process.env) {
  if (env.NODE_ENV !== 'production') return;
  const problems = [];
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32)
    problems.push('JWT_SECRET must be at least 32 random characters');
  if (!env.OTP_HASH_SECRET || env.OTP_HASH_SECRET.length < 32)
    problems.push('OTP_HASH_SECRET must be at least 32 random characters');
  if (env.OTP_HASH_SECRET && env.OTP_HASH_SECRET === env.JWT_SECRET)
    problems.push('OTP_HASH_SECRET must differ from JWT_SECRET');
  if (String(env.CAPTCHA_ENABLED).toLowerCase() === 'false')
    problems.push('CAPTCHA_ENABLED must not be false in production');
  if (String(env.DEV_LOG_OTP).toLowerCase() === 'true')
    problems.push('DEV_LOG_OTP must not be set in production');
  if (/localhost|127\.0\.0\.1/.test(env.FRONTEND_URL || ''))
    problems.push('FRONTEND_URL must be your real https website, not localhost');
  if (problems.length)
    throw new Error('Unsafe production configuration:\n - ' + problems.join('\n - '));
}
