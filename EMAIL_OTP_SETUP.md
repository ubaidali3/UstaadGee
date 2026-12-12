# UstaadBid Gmail OTP setup

1. In Google Account, enable 2-Step Verification and create an App Password (if available for your account). Use the 16-character App Password, NOT your Gmail account password.
2. Set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` in backend `.env`. Set a long random `OTP_HASH_SECRET` separate from `JWT_SECRET`. Never commit `.env`.
3. Backend: `npm install` then `npm run dev`. Frontend: `npm install` then `npm run dev`. Add `FRONTEND_URL=http://localhost:5173,http://localhost:5174` for both Vite ports.
4. Registration: enter details, receive OTP by Gmail, verify before account is created and logged in. Login: password, then email OTP, then authenticated cookie. OTP lasts 5 minutes, resend cooldown 60 seconds. Six wrong codes lock verification for 10 minutes (per email).
5. MongoDB Atlas must be reachable; SMTP access is also required. Check spam folder.
6. Old authenticator-based setup routes have been removed. Existing users can login with email OTP regardless of previous authenticator settings.

## Limitations and production hardening
- Not end-to-end tested against live MongoDB/Gmail.
- In a multi-server deployment, strengthen atomic lockout across concurrent requests, use transactional OTP consumption and registration, add IP/device throttling, cleanup/TTL retention policy, audit logging, and reliable email queues.
- Keep existing production secrets safe; rotate any credentials previously exposed.

## Troubleshooting (added)
- The terminal now prints the real reason (`Email error: EAUTH ...`) and the site shows a clearer message.
- `EAUTH` / "Email login was refused": SMTP_USER must be the same Gmail account that created the App Password. Spaces in the password are ignored.
- "Could not reach the email server": the network blocks the SMTP port. Try `SMTP_PORT=587`, another network, or turn off VPN/antivirus mail scanning.
- Local testing without email: add `DEV_LOG_OTP=true` to `backend/.env`; the 6-digit code is printed in the backend terminal. The server refuses to start in production with this set.

## Check your email setup in 30 seconds (added)
- When the backend starts it prints `Email (SMTP) OK: logged in as ...` or `Email (SMTP) NOT working: <reason>`.
- Send a real test mail without registering: `npm run email:test -- someone@gmail.com` (in the `backend` folder).
- Every sent code prints `Email sent to <address> | rejected: none | 250 ...` in the backend terminal. If you see that line, Gmail accepted the mail; look in Spam / Promotions / All Mail of the receiving address.
- The code is now in the subject (`123456 is your UstaadBid verification code`), so Gmail does not hide new mails inside an old conversation.
- If port 4000 is busy the backend now says so in plain words.
