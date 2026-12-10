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
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   │   └── health.test.ts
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

Create a `.env` file:

```env
DATABASE_URL="postgresql://postgres:your_password@localhost:5434/incubyte_booking?schema=public"
PORT=5000
JWT_SECRET="your_long_random_secret"
```

Replace the database password and JWT secret with your local development values.

### 4. Install dependencies

```bash
npm install
```

### 5. Run database migrations

```bash
npx prisma migrate deploy
npx prisma generate
```

### 6. Start the backend

```bash
npm run dev
```

The backend will run at:

http://localhost:5000

## Running Tests

The backend uses Vitest for running tests and Supertest for HTTP endpoint testing.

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
  - Verifies HTTP status code `200`.
  - Verifies the response body contains `{ "status": "ok" }`.

Test coverage will be expanded as additional features are implemented.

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