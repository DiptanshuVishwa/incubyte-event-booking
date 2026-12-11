# Event Ticket Booking System

A full-stack event ticket booking application developed as part of the Incubyte TDD Kata.

The goal is to build a system where users can discover events, book tickets, manage their bookings, and cancel reservations. Administrators will be able to create and manage events, update ticket availability, and oversee event capacity.

The project follows Test-Driven Development (TDD), using the Red-Green-Refactor cycle to guide implementation.

## Tech Stack

### Backend
- Node.js
- TypeScript
- Express.js
- PostgreSQL
- Prisma ORM
- JWT Authentication
- bcrypt for password hashing
- Zod for request validation

### Testing
- Vitest
- Supertest

### Frontend (planned)
- React
- JavaScript
- Tailwind CSS

## Project Structure

```text
incubyte-event-booking/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/
│   │   ├── lib/
│   │   ├── middleware/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── bookings/
│   │   │   ├── events/
│   │   │   └── users/
│   │   ├── routes/
│   │   ├── scripts/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   ├── prisma7.config.ts
│   └── package.json
├── docker-compose.yml
└── README.md
```

## Prerequisites

Make sure you have the following installed:

- Node.js (LTS)
- npm
- Docker Desktop
- Git

## Getting Started

### 1. Clone the repository

```bash
git clone YOUR_REPO_URL;
cd incubyte-event-booking
```

### 2. Start PostgreSQL

From the project root:

```bash
docker compose up -d
```

### 3. Configure the backend

Navigate to the backend directory:

```bash
cd backend
```

Create a `.env` file (see `backend/.env.example`):

```env
DATABASE_URL="postgresql://postgres:your_password@localhost:5434/incubyte_booking?schema=public"
TEST_DATABASE_URL="postgresql://postgres:your_password@localhost:5434/incubyte_booking_test?schema=public"
PORT=5000
JWT_SECRET="your_long_random_secret"
JWT_EXPIRES_IN="1h"
```

Replace the database password and JWT secret with your local development values.

### 4. Install dependencies

```bash
npm install
```

### 5. Run database migrations

```bash
npx prisma migrate deploy --config=prisma7.config.ts
npx prisma generate
```

To prepare the isolated test database (`incubyte_booking_test`) for integration tests, create the database in PostgreSQL and apply the same migrations using `TEST_DATABASE_URL` as `DATABASE_URL`:

```bash
docker exec incubyte-postgres psql -U postgres -c "CREATE DATABASE incubyte_booking_test;"
```

### 6. Provision an initial Admin user (controlled seed)

Public registration (`POST /api/auth/register`) always assigns the `USER` role and rejects self-assigned admin escalation. To provision an initial `ADMIN` account safely, configure admin credentials in `backend/.env` (or your shell environment):

```env
ADMIN_NAME="System Admin"
ADMIN_EMAIL="admin@example.com"
ADMIN_PASSWORD="your_strong_admin_password"
```

Then run the idempotent seed script from `backend/`:

```bash
npm run seed:admin
```

The script requires only `DATABASE_URL` and the `ADMIN_*` variables (it does not require `JWT_SECRET`). It validates the environment variables, normalizes the email, hashes the password with `bcrypt`, and skips creation if that `ADMIN` already exists without duplicating records or promoting existing `USER` accounts.

### 7. Start the backend

```bash
npm run dev
```

The backend will run at:

http://localhost:5000

## Running Tests

The backend uses Vitest for running tests and Supertest for HTTP endpoint testing against the isolated PostgreSQL test database (`TEST_DATABASE_URL`, enforced by `assertSafeTestDatabase` to permit destructive cleanup only against `incubyte_booking_test`).

Navigate to the backend directory:

```bash
cd backend
```

Run all tests:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

### Current Test Coverage

- Health check endpoint (`GET /api/health`)
  - Verifies HTTP status code `200` and `{ "status": "ok" }`.
- Prisma 7 PostgreSQL connectivity (`tests/db.test.ts`)
  - Verifies environment validation, singleton client reuse, PostgreSQL connection/disconnection lifecycle, and test-database safety guards.
- User registration (`POST /api/auth/register`)
  - Verifies input validation, email normalization, bcrypt password hashing, duplicate email handling, `USER`-only role enforcement, and omission of `passwordHash`.
- User login & JWT (`POST /api/auth/login`)
  - Verifies normalized email lookup, bcrypt verification, generic `401` errors without user enumeration, and JWT signing/verification/expiration.
- Authentication & ADMIN authorization middleware (`GET /api/users/me`, `GET /api/users`)
  - Verifies `401` on missing/malformed/invalid/expired tokens, `200` for authenticated access, and `403` when non-admin users access `ADMIN`-only routes.
- Controlled admin provisioning (`npm run seed:admin`)
  - Verifies environment validation (without requiring `JWT_SECRET`), bcrypt hashing, idempotency, non-promotion safety, and login/admin access.
- Event management & search (`POST /api/events`, `GET /api/events`, `GET /api/events/search`, `PUT /api/events/:id`, `DELETE /api/events/:id`)
  - `tests/events.create.test.ts`: Verifies ADMIN-only creation, event code whitespace/case normalization, case-insensitive duplicate `409` rejection, Decimal price & capacity validation, ISO-8601 dateTime & IANA timezone validation (`Asia/Kolkata` default), and `seatsAvailable = totalCapacity`.
  - `tests/events.list.test.ts`: Verifies authenticated listing for `USER`/`ADMIN`, exclusion of past events, ascending `dateTime` ordering, empty collection handling, and pagination.
  - `tests/events.search.test.ts`: Verifies independent & combined filters (`name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice`), inclusive price/date boundaries, full-day exclusive upper bound for date-only `dateTo`, `minPrice > maxPrice` rejection, and ascending `dateTime` sorting.
  - `tests/events.update.test.ts`: Verifies ADMIN-only partial/full updates, UUID/`404` handling, case-insensitive duplicate `eventCode` `409` protection, and capacity invariants preserving booked-ticket count.
  - `tests/events.delete.test.ts`: Verifies ADMIN-only deletion when no bookings exist and `409` protection preserving existing `CONFIRMED`/`CANCELLED` booking history.
- Booking engine, cancellation & seat management (`POST /api/events/:id/book`, `GET /api/bookings/me`, `POST /api/bookings/:id/cancel`, `POST /api/events/:id/add-seats`)
  - `tests/bookings.create.test.ts`: Verifies `USER`/`ADMIN` booking, `Decimal` price snapshot (`unitPriceAtBooking`, `totalPrice`), past-event/sold-out/boundary checks, historical price preservation, concurrent oversell protection, and concurrent admin capacity-update seat-accounting safety.
  - `tests/bookings.history.test.ts`: Verifies user-scoped history (`CONFIRMED` and `CANCELLED`), newest-first ordering, embedded event summary, preserved historical prices, and omission of sensitive user fields.
  - `tests/bookings.cancel.test.ts`: Verifies owner-only cancellation before event start, `CONFIRMED -> CANCELLED` atomic transition, seat restoration, permanent booking retention, concurrent double-cancellation protection, and PostgreSQL transaction rollback consistency.
  - `tests/events.addSeats.test.ts`: Verifies ADMIN-only seat additions, `totalCapacity`/`seatsAvailable` increments preserving booked tickets, 32-bit PostgreSQL integer overflow bounds, and concurrent `add-seats` + booking consistency.

### Concurrency & Locking Strategy (Phase 3)

- **Ticket booking (`POST /api/events/:id/book`)**: Executes inside `prisma.$transaction` using an atomic conditional `updateMany` (`WHERE id = ? AND dateTime > now AND seatsAvailable >= tickets`) that acquires a PostgreSQL row lock on `Event`, reads the locked `ticketPrice`, and creates the `CONFIRMED` booking in the same transaction.
- **Concurrent admin capacity updates (`PUT /api/events/:id` & `POST /api/events/:id/add-seats`)**: Both transactions acquire a `SELECT ... FOR UPDATE` row lock on `Event` before reading/updating capacity so concurrent bookings and capacity changes serialize cleanly without lost seat updates.
- **Booking cancellation (`POST /api/bookings/:id/cancel`)**: Executes inside `prisma.$transaction` using an atomic conditional transition on `Booking` (`WHERE id = ? AND userId = ? AND status = 'CONFIRMED'` -> `'CANCELLED'`) followed by an atomic `increment` on `Event.seatsAvailable` (`WHERE id = ? AND dateTime > now`), preventing double seat restoration and rolling back atomically on failure.

### TDD Evidence & Commit Workflow

- **Phase 1 execution record**: During initial Phase 1 implementation, each feature followed a local RED-GREEN-REFACTOR run sequence (`tests/db.test.ts` missing module error -> 6 passed; `tests/auth.register.test.ts` 6 x `404` -> 6 passed; `tests/auth.login.test.ts` missing `jwt.ts` -> 4 passed; `tests/auth.middleware.test.ts` missing `auth.ts` -> 8 passed; `tests/admin.seed.test.ts` missing `seedAdmin.ts` -> 5 passed). Note that commits `aa6bcae` through `1abb6ca` combined each increment's tests and implementation into single commits, so those Git commits alone do not separately display test-first ordering.
- **Test-first commit discipline (Phase 1 corrections, Phase 2 & Phase 3)**: Starting with the Phase 1 review corrections and continuing across all Phase 2 and Phase 3 slices, failing `test(...)` commits are recorded before `feat(...)`/`fix(...)` and `refactor(...)` commits (`035b61d` -> `b075be7`; `2e28c5f` -> `4a1d8e3` -> `91da3c0`; `02ea412` -> `c206c2c`; `2300dc6` -> `e5ed08f`; `5ac0352` -> `db3b7a0` -> `b5374d8`; `e06cf77` -> `59c9d40` -> `cf3b763`; `024ffae` -> `d977b6f`; `36981fb` -> `d3e20a2`; `d97e477` -> `9e3913c`; `cfb8957` -> `3fe445e`; `b81d7ab` -> `6fbb971`; `2cbd7f9` -> `86a0721` -> `a03a6c5`).

## My AI Usage

AI tools were used as engineering assistants during this project.

### How AI Was Used

- Understanding and applying Test-Driven Development.
- Discussing application architecture and technical decisions.
- Identifying edge cases and potential failure scenarios.
- Reviewing code for readability, maintainability, and correctness.
- Debugging errors and understanding their root causes.
- Improving documentation.

### Engineering Ownership

Implementation decisions are reviewed and understood by the developer. AI-generated suggestions are evaluated, tested, and adapted to the project's requirements rather than accepted blindly.

### Reflection

This project is an opportunity to strengthen practical TDD skills. The focus is on understanding the Red-Green-Refactor cycle, writing meaningful tests before implementation, and making incremental design improvements based on feedback from tests.

## AI Conversation History

Complete AI conversation histories used during development will be maintained in the root-level `prompts/` directory, as required by the assignment.
