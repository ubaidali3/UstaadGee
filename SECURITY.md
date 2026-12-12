# UstaadBid – security notes & go-live checklist

## What is already protected (and tested in `backend/tests/security.test.mjs`)
- **Login:** password (bcrypt) + 6-digit email code (HMAC-hashed, timing-safe compare, locks after 6 wrong tries). Same answer for unknown user / wrong password. Login is rate limited.
- **Sessions:** JWT in an `httpOnly` + `SameSite=Lax` cookie (`Secure` in production); the user is re-loaded from the database on every request, so a suspended user is logged out immediately.
- **Authorization:** every private route needs sign-in; admin routes need the admin role; booking/chat/bid/request actions check that you are a party to them (IDOR tests). Roles, skill, verification cannot be changed from the profile (mass-assignment tests).
- **Injection:** no operators accepted in body/query (NoSQL injection tests), regex input escaped, zod validation on bodies, request size limited to 100 KB (413).
- **Bots:** self-hosted captcha (distorted-text image, signed token, 5-minute expiry, each picture can be tried once) on login and register, plus rate limits. Switch off only for local debugging with `CAPTCHA_ENABLED=false`; the server refuses to start in production with it off.
- **CSRF:** SameSite cookie + `Origin` check on every write request.
- **Uploads:** signed-in only, 5 MB, real file signature (JPG/PNG/WebP) checked, stored on Cloudinary; only your own Cloudinary account's URLs are accepted in the database.
- **Privacy:** public endpoints never return emails, hashes or the street/house/landmark; technicians see the full address only after the booking is accepted.
- **HTTP layer:** Helmet headers (HSTS, CSP, nosniff…), strict CORS, no `X-Powered-By`, no stack traces, global rate limit (300/min/IP) + upload limit.
- **Frontend:** React escapes all text; no `innerHTML`/`eval`; no token in localStorage.

## Before you go live (you must do these)
1. **Rotate every secret** that was in the original project's `.env` (MongoDB password, JWT secret, Cloudinary keys, Gmail app password). Treat them as leaked. Never commit `.env`.
2. Set `NODE_ENV=production`, two different random 32+ char `JWT_SECRET` / `OTP_HASH_SECRET`, `FRONTEND_URL=https://your-domain`, `TRUST_PROXY=1` (behind a proxy). The server refuses to start in production with weak/missing values.
3. **HTTPS only.** Put the website and API on the **same parent domain** (e.g. `app.example.com` + `api.example.com`) so the SameSite cookie works. Do not use `SameSite=None` without keeping the Origin check.
4. MongoDB Atlas: create a user with only read/write on the `ustaadbid` database, allow only your server's IP (not 0.0.0.0/0), enable backups.
5. Create the first admin with `npm run make-admin -- you@email.com` on the server, then use a long unique password and a mailbox with its own 2-step verification (admin sign-in code goes to that mailbox).
6. Add security headers on the frontend host too (CSP, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`) – Vercel/Netlify/Nginx config.
7. Run `npm audit` in `backend/` and `frontend/` regularly and update. Known open item: `zod` 3.x advisory (memory use on huge arrays) – limited by the 100 KB body cap; plan an upgrade to zod 4.
8. Have a **lawyer** review the legal documents and a **professional penetration test** before taking real money/customers. Automated tests are not a guarantee of "100% secure".

## Known limitations / ideas for later
- Logging out clears the cookie but a copied token stays valid until it expires (8 h). Add a token-version field if you need instant revocation.
- The built-in captcha stops simple bots only. If you still see bot sign-ups, swap it for Cloudflare Turnstile. If your frontend host sets a CSP, allow `img-src data:` so the captcha picture shows.
- Email codes depend on your SMTP provider; use a transactional service (Resend/SES/Brevo) instead of a personal Gmail for production.
- Add error monitoring (Sentry) and uptime alerts.
