# ChatGPT — Backend Implementation and Verification

> Reconstructed record from the conversation context available here; not a verbatim export.

## Backend completion

The backend was completed in three phases.

### Phase 1 — Authentication and infrastructure

Implemented:
- Database configuration and Prisma setup.
- User registration and login.
- Password hashing.
- JWT authentication middleware.
- Role-based authorization.
- Admin seed script.
- Test database safety guard.

Review corrections included:
- Restricting the test database guard to the exact `incubyte_booking_test` database.
- Decoupling admin seeding from JWT configuration.
- Documenting the actual TDD history honestly.

### Phase 2 — Event management

Implemented:
- Create events.
- List upcoming events with pagination.
- Search and filter events.
- Update events.
- Delete events, subject to booking-history safeguards.
- Validation and admin authorization.

Routes:
- `POST /api/events`
- `GET /api/events`
- `GET /api/events/search`
- `PUT /api/events/:id`
- `DELETE /api/events/:id`

### Phase 3 — Booking engine

Implemented:
- Book tickets.
- View the authenticated user's booking history.
- Cancel bookings.
- Restore seats on cancellation.
- Add seats as an administrator.
- Prevent overselling.
- Prevent duplicate cancellation and duplicate seat restoration.
- Enforce booking ownership.
- Reject booking/cancellation after an event starts.
- Handle concurrent booking and cancellation safely.

Routes:
- `POST /api/events/:id/book`
- `POST /api/events/:id/add-seats`
- `GET /api/bookings/me`
- `POST /api/bookings/:id/cancel`

## Important backend contracts

- Registration creates a USER and does not return a JWT.
- Login returns `{ token, user }`.
- Authenticated requests use `Authorization: Bearer <token>`.
- Admin endpoints require ADMIN role.
- Booking body: `{ tickets: positiveInteger }`.
- Add-seats body: `{ seats: positiveInteger }`.
- Cancellation has no request body.
- Monetary values are returned as decimal strings.
- Error responses use `{ error: { code, message, details? } }`.
- Event listing/search are authenticated and return paginated upcoming events.
- Backend transactions and concurrency handling are authoritative; the frontend must not invent inventory state.

## Final concurrency race correction

A stale-time race was found when a transaction waited for the Event row lock. The event could start during the wait, while an earlier timestamp still allowed booking or cancellation.

Regression tests reproduced the issue:
- Booking incorrectly returned `201` instead of `409`.
- Cancellation incorrectly returned `200` instead of `409`.

The fix captured a fresh timestamp after acquiring the Event row lock and rechecked the locked event's start time.

Focused tests after the fix:
- Booking: 12/12.
- Cancellation: 9/9.
- Total: 21/21.

Final backend verification reported:
- 15 test files passed.
- 95 tests passed.
- TypeScript check: zero errors.

Commits:
- `b968c22ec8566b64c90872f24db1fc51378d82eb` — regression tests.
- `c7a3bf8b617f7f340e09c955a77886fab98ad95b` — concurrency fix.

The final commit was pushed to `origin/main`.

## Local database and service setup notes

Incubyte PostgreSQL container:
- Host port: `5434`
- Database: `incubyte_booking`

Other project containers were already using ports including 5432, 5433, 6379, 6380, 5672 and 15672. The user was instructed not to stop or remove unrelated containers.

Backend local server ran on port `5000`.
