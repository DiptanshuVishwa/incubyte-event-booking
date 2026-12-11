# ChatGPT — Incubyte Assignment: Project Context and Requirements

> This is a reconstructed project-session record based on the conversation context available here. It is not a verbatim ChatGPT export. Retain the official, complete ChatGPT export separately when it becomes available.

## Assignment context

The work concerns the Incubyte Event Ticket Booking System assignment. The user is building a full-stack application and wants to demonstrate sound engineering decisions, strict TDD, reliable backend behavior, polished frontend UX, and complete submission documentation.

The user prefers step-by-step guidance, practical commands, careful review, and avoiding unnecessary rewrites or risky changes.

## Core assignment expectations discussed

- Build an event ticket booking application with authentication and role-based access.
- Support event discovery, event administration, booking, booking history, cancellation, and seat management.
- Prevent overselling and duplicate cancellation.
- Preserve booking ownership and event-start eligibility rules.
- Use a React frontend integrated with the existing backend.
- Follow TDD and provide credible evidence of RED/GREEN/REFACTOR.
- Provide a clear README, screenshots, test report, and AI usage documentation.
- Preserve complete AI chat histories under a root `prompts/` directory.

## Repository and stack

Repository:
`https://github.com/DiptanshuVishwa/incubyte-event-booking.git`

Local project directory:
`D:\\Incubyte\\incubyte-event-booking`

Backend:
- Express 5
- TypeScript
- Prisma
- PostgreSQL
- JWT authentication
- bcrypt password hashing
- Zod validation
- Vitest and Supertest

Frontend:
- React
- Vite
- JavaScript
- Tailwind CSS
- React Router
- Axios
- Vitest
- React Testing Library

The backend is the only source of truth. The frontend must not introduce another backend, database, authentication provider, or mock production API.

## Git and workflow constraints

- Backend work was completed on `main`.
- Frontend work was performed on `feature/frontend-bolt`.
- Do not merge the frontend branch into `main` without review and approval.
- Preserve backend files and existing Docker containers.
- Keep frontend and backend dependencies separate.
- Keep secrets and local `.env` files out of Git.
- Every AI-assisted commit should carry the required co-author trailer.

## TDD expectations

For each meaningful feature:
1. Write tests first.
2. Run them and demonstrate RED.
3. Commit the failing tests separately.
4. Implement the smallest correct behavior.
5. Run tests and demonstrate GREEN.
6. Refactor separately where appropriate.
7. Commit with a descriptive message and the AI co-author trailer.

The conversation also identified that some earlier Bolt commits combined tests and implementation. This history should be disclosed honestly rather than retroactively described as strict TDD.
