# Project memory

## Product intent & audience

- Incubyte Event Ticket Booking System: users browse upcoming events, book/cancel tickets, view booking history; admins manage events (create/update/delete, add seats).
- Two roles: USER (default via register) and ADMIN (created only via backend seed script with `ADMIN_*` env vars; no runtime admin creation).
- Backend is completed, approved, and must be reused as-is. Frontend only: React + Vite + JavaScript + Tailwind CSS, placed in a `frontend/` directory. No new backend, DB, auth provider, or mock APIs.

## Brand personality & voice

- Not yet established; frontend UI tone TBD. Assume clean, professional SaaS-style product copy until user specifies otherwise.

## Visual design & UX direction

- No design system, palette, or typography chosen yet. Tailwind CSS is the styling layer; no component library decided.
- Practical UX needs inferred from API: event list/search with pagination, field-level validation messages, price formatting (backend sends price strings, render with `toFixed(2)`), event-local timezone rendering via `Intl.DateTimeFormat` + `timezone` field, admin-only UI gated on `user.role === "ADMIN"` (backend enforces anyway).

## Decisions, constraints & rationale

- **Do not modify any existing files** until user approves; this turn was inspection-only.
- Stack (existing backend): Express 5 + TypeScript (ESM, tsx), Prisma 7 (`@prisma/adapter-pg`, generated client in `backend/generated/`, gitignored), PostgreSQL via docker-compose (host port **5434**, db `incubyte_booking`), bcrypt, jsonwebtoken, zod, Vitest.
- **CORS is not enabled** in the backend (cors package installed but unused). Frontend must use the **Vite dev-server proxy** (`server.proxy` → `http://localhost:5000`) and call `/api/...` relatively in dev. Deployment needs a reverse proxy or an approved one-line backend CORS change.
- Backend env vars (none committed; no `.env`/`.env.example` in repo): `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN` (default 1h), `PORT` (default 5000). Backend won't start without them. Never commit or store these values; secrets belong in `.env` (gitignored) or secure storage only. Admin seed requires `ADMIN_NAME`/`ADMIN_EMAIL`/`ADMIN_PASSWORD` env vars.
- Auth: JWT Bearer tokens. Login returns `{ token, user }`; send `Authorization: Bearer <token>` on protected routes. Register returns user only (no token — user must log in after). Cancel/my-bookings are server-scoped to the token's userId.
- Key routes (all under `/api`): `GET /health`; `POST /auth/register`, `POST /auth/login`; `GET /users/me`, `GET /users` (admin); `POST /events` (admin), `GET /events` + `GET /events/search` (paged, upcoming only, soonest first), `POST /events/:id/book`, `POST /events/:id/add-seats` (admin), `PUT /events/:id` (admin), `DELETE /events/:id` (admin, blocked if bookings exist); `GET /bookings/me`, `POST /bookings/:id/cancel`.
- Error envelope everywhere: `{ error: { code, message, details? } }`; codes include `VALIDATION_ERROR` (400, `details[].message` is Zod-formatted), `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT` (e.g. insufficient seats, event started, duplicate eventCode/email, double-cancel).
- Data shape notes: `ticketPrice`/`totalPrice`/`unitPriceAtBooking` arrive as strings (parse with `Number(...)`); dates are ISO-8601 UTC; event `dateTime` must be submitted with timezone offset; `eventCode` is unique and uppercased; booking snapshots price at booking time; cancellation returns seats automatically.
- A Supabase instance is attached to the project but intentionally unused; backend uses its own PostgreSQL.

## Open questions & assumptions

- Awaiting user approval before scaffolding the frontend (`frontend/` with auth pages, event browse/search, booking flow, booking history + cancel, admin screens) — no backend changes.
- Deployment strategy unresolved: reverse proxy vs. approved backend CORS enablement.
- No `.env` exists yet — need user-provided values (or confirmation to create a local gitignored `.env`) before running the backend.
- Visual design (colors, typography, layout, component patterns) undefined; confirm preferences or proceed with a sensible Tailwind default.