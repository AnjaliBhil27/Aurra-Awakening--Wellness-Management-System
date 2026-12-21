# AURRA AWAKENING — Wellness Platform

A full-stack, role-based holistic wellness platform: public informative website + payment-gated
User/Trainer/Admin dashboards, session booking, postponement workflow, and notifications.

## Structure
- `backend/` — Node.js, Express, MongoDB (Mongoose), JWT auth, role-based middleware
- `frontend/` — React, Vite, React Router, Tailwind CSS

## Setup

### Backend
```
cd backend
cp .env.example .env      # edit MONGO_URI, JWT_SECRET, ADMIN_EMAIL/PASSWORD
npm install
npm run seed               # creates demo plans + 2 demo trainers (password: Trainer@123)
npm run dev                 # http://localhost:5000
```

### Frontend
```
cd frontend
npm install
npm run dev                 # http://localhost:5173 (proxies /api to backend)
```

## Demo logins
- Admin: whatever you set as ADMIN_EMAIL / ADMIN_PASSWORD in backend/.env
- Trainers (after seeding): ananya@aurraawakening.com / rohan@aurraawakening.com, password Trainer@123
- Users: register through the website (payment-first flow — use "Simulate Successful Payment" on Checkout)

## Payment gateway
Checkout uses a mock, server-verified payment flow (see `backend/controllers/paymentController.js`).
It's structured to be swapped for real Razorpay order creation + signature verification — no card data
is ever stored, and account activation only happens after backend verification succeeds.

## Notes
- Content (services, modalities, FAQ, pricing) is placeholder/demo based on the brief. Replace with
  the exact copy from aurraawakening.com before going live, and swap in your Razorpay keys.
- Role-based authorization is enforced server-side (JWT + role middleware), not just hidden in the UI.

## Workflow (updated)
1. User registers **and picks a modality + trainer on the same form**. Submitting saves the registration and sends the
   trainer a request in one step. The success screen shows **"Your trainer request has been sent successfully!"** and a
   **"Complete Your Payment"** button -> plan selection (plans of their modality) -> payment -> login -> dashboard.
2. **Payment never waits for the trainer.** `trainerRequestStatus` (none / pending / accepted / rejected),
   `registrationStatus` (registered / active / suspended) and `paymentStatus` are independent
   (`statusSnapshot` in `backend/utils/trainerRequests.js`; stored in `trainerAssignmentStatus`, `accountStatus`, `paymentStatus`).
3. The trainer accepts / rejects from *My Clients > Client Requests* (unchanged). On **reject** the user sees a banner on their
   dashboard (and on the plan page if unpaid) plus a notification, with a **Select Another Trainer** button. Choosing again
   updates the same user record and opens a new request (the rejected one stays in the history); it is repeatable until a
   trainer accepts, never re-registers or re-charges the user, and trainers who already declined are not offered again.
   Once a trainer has **accepted** the choice is permanent (unchanged).
4. User **books their own sessions** with that trainer from *Dashboard -> Book a Session*. The trainer only
   manages availability, adds meeting links and requests postponements (Admin approval unchanged).

## Day-based plans / session credits
- A plan is a package of N *session days* (credits), e.g. 7-Day, 10-Day. Admin configures name, modality
  (or "All"), session days, price, description, duration and an **optional** expiry. Empty expiry = never expires.
- Credits can be used on any dates; gaps between sessions cost nothing.
- Booking **reserves** a credit (cannot book more than remaining). A credit is **consumed once, on completion**.
- Cancelled sessions never consume a credit (reservation is released). Postponed/rescheduled sessions are the same
  document and keep their reservation. Duplicate completion requests cannot deduct twice (`Session.creditConsumed`).
- Buying again while credits remain adds to the balance; with a zero balance a fresh package starts.

## Data migration notes
No data is deleted or reset. Old plans without `modality` are treated as "All"; old trainer-booked sessions
(no `bookedVia`) were already deducted at booking, so completing them never deducts again.
Run `npm run seed` to add the 7-Day / 10-Day plans to an existing database (only inserts if missing).
The new unique index on `Session(trainerId,date,time)` is partial (active slots only) and builds automatically.

## Attendance, auto-cancellation & blocked dates (new)
All of this is decided on the server (`backend/utils/attendance*.js`), checked every minute by a background sweeper that also
catches up after downtime - nothing depends on a dashboard being open.

- **Joining**: trainers and clients join through `POST /api/sessions/:id/join`. The server stamps the time, checks the window
  (opens 10 min before start) and only then returns the meeting link (users never receive the link in list responses).
- **Trainer must join within 15 min of the start** (in the session's timezone) -> otherwise `Cancelled - Trainer No Show`:
  trainer salary deducted (ledger: `SalaryAdjustment`), client credit untouched.
- **Client may join any time before the scheduled end**; the trainer must still attend the remaining time.
- **Trainer attended, client never joined** -> `Cancelled - Client No Show`: trainer paid (`SessionEarning`, type `client_no_show`), 1 credit deducted.
- **Both joined** -> auto-`Completed` at the scheduled end: normal pay + 1 credit.
- Late trainer join after a cancellation is rejected, recorded, and (if the client was waiting) flagged for Admin, who can *waive* the deduction.
- Sessions awaiting a postponement decision are never auto-cancelled (flagged instead); an approved reschedule recomputes the deadlines.
- Trainers cannot cancel or request postponement once a session has started.
- **Blocked dates**: `POST /api/trainers/me/blocked-dates {date}` / `DELETE /api/trainers/me/blocked-dates/:date`. A date holding booked sessions is
  refused (409 + list of sessions); booking on a blocked date is rejected server-side.
- Config (env, optional): `APP_TIMEZONE`, `SESSION_DURATION_MINUTES`, `TRAINER_GRACE_MINUTES`, `JOIN_OPEN_MINUTES_BEFORE`, `ATTENDANCE_SWEEP_SECONDS`.
- Sessions that already ended before this release are marked `legacy_not_evaluated` + flagged for Admin; they are never auto-penalised.
- `npm test` (backend) runs the rule/scenario tests (no database needed).

## Registration / trainer request / admin dashboard update
- New public, read-only endpoint `GET /api/auth/user/trainers?modality=` feeds the registration form (name, photo, modality, bio only).
- `POST /api/auth/user/register` accepts `trainerId`; the trainer is validated **before** anything is saved.
- `paymentController` no longer requires an accepted trainer (suspended accounts still cannot pay). Verification also re-checks plan/modality.
- Admin dashboard: maroon/cream theme (scoped to `.admin-theme`, driven by CSS variables so the user and trainer dashboards are unchanged),
  grouped navigation, one-call Overview, tables that become cards on phones. `npm test` now also runs `test/flow.test.js` (controllers against in-memory models).

## Registration flow (current)
Registration → Choose Trainer → Choose Plan → Payment → Complete → Login → Dashboard.
- Registration saves an unpaid, inactive account. Trainers (from `/api/users/trainers/available`, limited to the registered modality) and plans are chosen next.
- The account is activated only after `POST /api/payments/verify` succeeds on the server (with `RAZORPAY_KEY_ID/SECRET` set, the Razorpay HMAC signature is verified; otherwise the existing dev mock is used). The user is then sent to the Login page.
- Dashboard APIs for users are blocked by the `requireActiveUser` middleware until the account is active.
- Trainer photos (JPG/JPEG/PNG, ≤ 2 MB) are uploaded from Admin → Add Trainer, validated on the server and stored in `backend/uploads/trainers` (served at `/uploads/...`). The public Team page reads `/api/trainers/public`.
