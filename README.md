# UstaadBid

**Business name: UstadGee.com** (the operator named in the legal documents).

Repair marketplace: customers post repairs, verified technicians bid, cash on completion, digital warranties.
React (Vite) frontend + Express/MongoDB backend, email OTP sign-in.

## Run locally
1. `cd backend && npm install`, copy `.env.example` to `.env`, fill in values, `npm run dev`
2. `cd frontend && npm install && npm run dev` then open http://localhost:5173
3. First admin: register normally, then `cd backend && npm run make-admin -- your@email.com`, sign out and in again.

## What changed in this version
**Frontend (full redesign):** new design system, animated home page, role-aware navigation with notification badge,
toasts and modals instead of browser prompts, OTP boxes with resend timer, search and filters for jobs and technicians,
technician profiles with reviews, booking progress tracker, live-polling chat, warranty progress, admin panel with stats,
skeleton loading, mobile layout, reduced-motion support.

**Backend fixes:**
- Rate limiter was applied to `/auth/me` (30 requests/15 min), logging users out on refresh. Now only on login/register/OTP routes.
- Async route errors could crash the server. All routes are now wrapped.
- Profile fields (city, area, skills) were not returned after login. Fixed.
- Admin accounts hit a 403 on the dashboard. Fixed.
- Direct bookings had no price, so warranties could not be issued. Technician now quotes price and warranty on accept.
- Job detail no longer depends on the first 50 jobs. New `GET /requests/:id`.
- New: technician profiles and ratings, booking cancel, notifications (unread count, mark all), dispute resolution,
  suspend/restore technician, admin overview, OTP cleanup index, `make-admin` script, `.env.example`.

## Security
Your original `.env` files were inside the archive. Rotate the MongoDB password, JWT secret, Cloudinary secret and Gmail app password, and never share `.env`.

## Still to do before public launch
Socket.IO real-time chat, CSRF tokens, automated tests, password reset, technician document verification.

## Captcha
Login and register need a captcha (`GET /api/auth/captcha`, answer sent as `captchaToken` + `captchaAnswer`). Self-hosted: no keys or accounts. Code: `backend/src/services/captcha.js`, `frontend/src/components/Captcha.jsx`. `CAPTCHA_ENABLED=false` disables it for local debugging only.

## Legal & terms system
Public pages (no login): `/legal`, `/terms`, `/customer-agreement`, `/technician-agreement`, `/privacy`,
`/cancellation-policy`, `/warranty-policy`, `/refund-payment-policy` (linked from the footer).

- **Content:** `frontend/src/legal/legalContent.js`. Text in `[[double brackets]]` is a placeholder (company name, address, support
  email, phone, registration, retention periods, fees, jurisdiction). **A qualified Pakistani lawyer must review all documents before
  launch.** Then set `VITE_LEGAL_DRAFT_NOTICE=false` to hide the draft banner.
- **Versions:** `backend/src/config/legal.js` (authoritative) and `legalContent.js` must match. To publish a new version bump
  `version`/`lastUpdated` in both. Existing users get a banner asking them to accept it. Set `LEGAL_ENFORCE_REACCEPTANCE=true` (backend)
  to also block posting/bidding/booking until they do (default `false`, so existing users are never locked out).
- **Registration:** customers accept Terms + Customer Agreement + Privacy; technicians accept Terms + Technician Agreement + Privacy.
  Validated on the backend (`/auth/register`), stored when the account is created (`LegalAcceptance`, append-only).
- **Booking confirmation:** both sides confirm a service-terms summary (bid, accept bid, direct booking, accept direct booking);
  stored on the booking (`serviceTerms`). Statuses and payment logic are unchanged.
- **Reports:** the existing Dispute system now has types, photo evidence and admin-only investigation notes. Admin panel has
  "Reports & disputes" and "Legal" tabs. Opening a booking chat from a report is written to the audit log.
- **Tests:** `cd backend && TEST_MONGO_URI=mongodb://127.0.0.1:27017/ustaadbid_test npm test` (use a disposable database; the suite
  drops it). Add `TEST_FERRET=1` only when running against FerretDB instead of real MongoDB.
- Privacy fix: public `GET /requests` and `/requests/:id` no longer return the customer's id/name/city.

## Structured address, technician skills & strict category matching
- **Address:** every user has `address` {country, province, city, area, street, houseNumber, landmark, postalCode(optional)}. Legacy `city`/`area` stay in sync. Public/technician views of requests show city + area only; a booking snapshots the full address (`Booking.serviceAddress`) and the technician sees street/house/landmark only once the booking is confirmed or later.
- **Skills:** a technician has exactly one `primarySkill` out of six fixed slugs (`ac_repair`, `electrical_work`, `plumbing`, `refrigerator_repair`, `washing_machine_repair`, `general_appliance_repair`) plus optional fixed subtypes. Definitions: `backend/src/config/categories.js` (mirrored in `frontend/src/lib.js`).
- **Strict matching (backend-enforced):** a technician only lists/views/bids/accepts jobs where `request.category === primarySkill` and `skillStatus === 'approved'`. Client-sent category is ignored for technicians; violations return 403 and are logged to `SecurityEvent` (admin "Security" tab).
- **Changing skill:** technician sends a request (`POST /skill-change-requests`); admin approves/rejects (admin tab "Skill requests") or sets it directly.
- **Existing data:** `npm run migrate` (also runs automatically on server start, idempotent) maps old category names to slugs (unknown → General Home Appliance Repair, original kept in `legacyCategory`), copies legacy city/area into `address`, and marks technicians without a skill `needs_selection` — they must choose a skill (admin-approved) before they see jobs.
- **Flags:** `PUBLIC_JOB_BROWSING=true|false` (anonymous job list), `LEGAL_ENFORCE_REACCEPTANCE`.
- **Tests:** `cd backend && TEST_MONGO_URI=<disposable db> npm test` (never point at production).

## Security
See [SECURITY.md](SECURITY.md) for what is protected and the go-live checklist.

## Code layout (where to find things)
**Backend** (`backend/src`)
- `server.js` – starts Express. `routes/api.js` only mounts the feature routers.
- `routes/` – one file per feature: `auth`, `profile`, `uploads`, `technicians`, `requests`, `bids`, `bookings`, `messages`, `payments`, `warranties`, `reviews`, `notifications`, `disputes`, `admin`, `legal`, `skills`. Shared helpers: `routes/helpers.js`.
- `models/` – one Mongoose model per file (`User.js`, `Booking.js`, …); `models/index.js` re-exports them.
- `services/` – reusable logic (address, skill matching, legal, email OTP, migration). `config/` – fixed lists (categories, legal documents). `middleware/` – auth.

**Frontend** (`frontend/src`)
- `App.jsx` – routes. `components/` – reusable UI (Button, Modal, Field, AddressFields…) and `components/layout/` (Header, Footer). `ui.jsx` and `lib.js` simply re-export them so imports stay short.
- `lib/` – `api.js`, `format.js`, `categories.js`, `address.js`, `disputes.js`, `hooks.js`.
- `pages/<feature>/` – one component per file: `home`, `jobs`, `technicians`, `auth`, `customer`, `messages`, `warranties`, `notifications`, `profile`, `admin`, `legal`.
- Code style: Prettier (`.prettierrc`).
