# Event Ticket Booking System

A full-stack event ticket booking application developed as part of the Incubyte TDD assignment.

The application allows users to discover events, book tickets, view booking history, and cancel reservations. Administrators can create and manage events, update ticket availability, and oversee event capacity.

The project uses a test-driven development approach, with an emphasis on correctness, concurrency safety, and maintainable code.

## Tech Stack

### Backend
- Node.js
- TypeScript
- Express 5
- PostgreSQL
- Prisma ORM 7
- JWT authentication
- bcrypt password hashing
- Zod validation

### Frontend
- React 18
- JavaScript
- Vite 6
- React Router 6
- Tailwind CSS 3
- Axios
- Lucide React

### Testing
- Backend: Vitest, Supertest
- Frontend: Vitest, React Testing Library, jsdom

### Infrastructure
- Docker Compose
- PostgreSQL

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
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   ├── .env.example
│   ├── vite.config.js
│   └── package.json
├── docs/
├── prompts/
├── screenshots/
├── docker-compose.yml
└── README.md
```

## Prerequisites

Install the following:

- Node.js LTS
- npm
- Docker Desktop
- Git

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/DiptanshuVishwa/incubyte-event-booking.git
cd incubyte-event-booking
```

### 2. Start PostgreSQL

From the project root:

```bash
docker compose up -d
```

The development PostgreSQL database is exposed on port `5434`.

### 3. Configure the backend

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example` as a reference.

Configure the following variables with your local values:

```env
DATABASE_URL="postgresql://postgres:your_password@localhost:5434/incubyte_booking?schema=public"
TEST_DATABASE_URL="postgresql://postgres:your_password@localhost:5434/incubyte_booking_test?schema=public"
PORT=5000
JWT_SECRET="your_long_random_secret"
JWT_EXPIRES_IN="1h"
```

Do not commit the actual `.env` file or credentials.

### 4. Run database migrations

From the `backend/` directory:

```bash
npx prisma migrate deploy --config=prisma7.config.ts
npx prisma generate
```

Create the isolated test database:

```bash
docker exec incubyte-postgres psql -U postgres -c "CREATE DATABASE incubyte_booking_test;"
```

Apply the project migrations to the test database using `TEST_DATABASE_URL` as the database URL for that migration operation.

### 5. Provision an Admin account

Configure the following variables in `backend/.env`:

```env
ADMIN_NAME="System Admin"
ADMIN_EMAIL="admin@example.com"
ADMIN_PASSWORD="your_strong_admin_password"
```

Run:

```bash
npm run seed:admin
```

The seed script validates the environment, hashes the password, and creates an ADMIN account idempotently. Public registration does not allow users to assign themselves the ADMIN role.

### 6. Start the backend

From `backend/`:

```bash
npm run dev
```

Backend URL:

`http://localhost:5000`

### 7. Configure and start the frontend

Open another terminal:

```bash
cd frontend
npm install
```

The supplied `.env.example` contains:

```env
VITE_BACKEND_ORIGIN_URL=http://localhost:5000
VITE_API_BASE_URL=/api
```

Create a local `.env` using these values if needed.

Start the frontend:

```bash
npm run dev
```

Frontend URL:

`http://localhost:3000`

Vite proxies requests beginning with `/api` to the backend origin configured through `VITE_BACKEND_ORIGIN_URL`.

For a different backend origin, update that environment variable.

## Running Tests

### Backend

```bash
cd backend
npm test
```

Watch mode:

```bash
npm run test:watch
```

### Frontend

```bash
cd frontend
npm test
```

Watch mode:

```bash
npm run test:watch
```

### Production build

```bash
cd frontend
npm run build
```

To preview the production build:

```bash
npm run preview
```

See `docs/TEST_REPORT.md` for the recorded test and build results.

## Core Features

### Authentication and Authorization
- User registration and login.
- Password hashing using bcrypt.
- JWT-based authentication.
- Role-based access control for USER and ADMIN.
- Controlled Admin provisioning.

### Event Management
- Admin-only event creation, updating, and deletion.
- Case-insensitive event-code uniqueness.
- Event listing and filtering.
- Pagination and date-based filtering.
- Event capacity management.

### Booking Management
- Authenticated ticket booking.
- Booking history for the logged-in user.
- Ticket cancellation.
- Historical booking price preservation.
- Seat availability restoration after cancellation.

### Admin Capacity Management
- Add seats to existing events.
- Preserve booked-ticket counts during capacity changes.
- Prevent deletion when booking history exists.

## Concurrency and Data Integrity

The booking engine uses PostgreSQL transactions and atomic database operations to protect ticket availability.

- **Booking:** A conditional atomic update checks event timing and available seats before creating a booking in the same transaction.
- **Capacity updates:** Row-level locking serializes concurrent event capacity changes and bookings.
- **Cancellation:** An atomic booking status transition prevents double cancellation and duplicate seat restoration.
- **Historical records:** Booking records are retained to preserve booking history and prevent unsafe event deletion.

## TDD Approach

The project uses the Red-Green-Refactor approach:

1. Write a test describing the expected behavior.
2. Run the test and verify the failure.
3. Implement the minimum code required to pass.
4. Refactor while keeping tests green.

The development history includes both test-first commits and implementation commits. The README's TDD evidence section documents the actual workflow and its limitations.

## My AI Usage

AI tools were used as engineering assistants during development for:
- Understanding and applying TDD.
- Discussing architecture and implementation decisions.
- Identifying edge cases and concurrency risks.
- Reviewing code and suggesting improvements.
- Debugging and explaining errors.
- Supporting frontend development and documentation.

AI suggestions were reviewed and tested before being incorporated. Engineering decisions, implementation review, local verification, and final acceptance remained the developer's responsibility.

The `prompts/` directory contains the available AI interaction records and supporting development notes. Reconstructed notes are identified as such; they are not represented as original conversation exports.

## Documentation and Evidence

- `docs/TEST_REPORT.md` – recorded test and build results.
- `screenshots/` – application screenshots.
- `prompts/` – AI development history and supporting records.

# Application Screenshots

These screenshots document the AFTERHOURS Event Booking System user interface.

## Screenshots

1. `01-upcoming-events.png` — Event discovery page with search and filters.
2. `02-admin-dashboard-event-created.png` — Admin dashboard showing a created event.
3. `03-admin-create-event-form.png` — Create-event form.
4. `04-admin-dashboard-empty-state.png` — Admin dashboard empty state.
5. `05-my-bookings-empty-state.png` — My Bookings empty state.
6. `06-registration-form-filled.png` — Registration form with sample values.
7. `07-registration-form-empty.png` — Registration form initial state.
8. `08-login-invalid-credentials.png` — Login page displaying invalid-credentials feedback.
9. `09-login-form-empty.png` — Login form initial state.

All images are captured from the local application during manual UI verification.
