import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { BookingStatus, UserRole } from "../generated/prisma/client.js";
import { app } from "../src/app.js";
import { disconnectDatabase, getPrismaClient } from "../src/lib/prisma.js";
import { createAuthenticatedUser } from "./helpers/auth.js";
import { cleanDatabase } from "./helpers/db.js";
import { createEventRecord } from "./helpers/events.js";

const MAX_PG_INT = 2_147_483_647;

describe("POST /api/events/:id/add-seats", () => {
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    await cleanDatabase();
    const admin = await createAuthenticatedUser({
      email: "admin@example.com",
      role: UserRole.ADMIN,
    });
    const user = await createAuthenticatedUser({
      email: "user@example.com",
      role: UserRole.USER,
    });
    adminToken = admin.token;
    userToken = user.token;
  });

  afterAll(async () => {
    await cleanDatabase();
    await disconnectDatabase();
  });

  it("allows an ADMIN to add seats, incrementing totalCapacity and seatsAvailable while preserving booked count", async () => {
    const event = await createEventRecord({
      eventCode: "ADD-SEATS-01",
      totalCapacity: 100,
      seatsAvailable: 60, // 40 booked
    });

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({
      id: event.id,
      totalCapacity: 150,
      seatsAvailable: 110,
    });
    expect(
      response.body.event.totalCapacity - response.body.event.seatsAvailable
    ).toBe(40);

    const prisma = getPrismaClient();
    const persisted = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(persisted?.totalCapacity).toBe(150);
    expect(persisted?.seatsAvailable).toBe(110);
  });

  it("rejects standard USER with 403 and unauthenticated requests with 401", async () => {
    const event = await createEventRecord({ eventCode: "ADD-AUTH-01" });

    const userRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ seats: 10 });
    expect(userRes.status).toBe(403);

    const unauthRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 10 });
    expect(unauthRes.status).toBe(401);
  });

  it("returns 400 for invalid UUID and 404 for nonexistent event", async () => {
    const badIdRes = await request(app)
      .post("/api/events/invalid-uuid/add-seats")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(badIdRes.status).toBe(400);

    const notFoundRes = await request(app)
      .post("/api/events/11111111-1111-4111-8111-111111111111/add-seats")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(notFoundRes.status).toBe(404);
  });

  it("rejects missing, zero, negative, fractional, and non-integer seat counts with 400", async () => {
    const event = await createEventRecord({ eventCode: "ADD-VAL-01" });

    for (const payload of [
      {},
      { seats: 0 },
      { seats: -5 },
      { seats: 2.5 },
      { seats: "50" },
      { seats: MAX_PG_INT + 1 },
    ]) {
      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send(payload);
      expect(response.status).toBe(400);
    }
  });

  it("handles maximum capacity boundary safely and rejects integer overflow", async () => {
    const event = await createEventRecord({
      eventCode: "ADD-OVERFLOW-01",
      totalCapacity: MAX_PG_INT - 1,
      seatsAvailable: MAX_PG_INT - 1,
    });

    // Exact boundary reaching MAX_PG_INT succeeds
    const boundaryRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 1 });
    expect(boundaryRes.status).toBe(200);
    expect(boundaryRes.body.event.totalCapacity).toBe(MAX_PG_INT);
    expect(boundaryRes.body.event.seatsAvailable).toBe(MAX_PG_INT);

    // Exceeding MAX_PG_INT is rejected cleanly without corrupting state
    const overflowRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 1 });
    expect(overflowRes.status).toBe(400);

    const prisma = getPrismaClient();
    const persisted = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(persisted?.totalCapacity).toBe(MAX_PG_INT);
    expect(persisted?.seatsAvailable).toBe(MAX_PG_INT);
  });

  it("preserves exact seat accounting when add-seats runs concurrently with bookings", async () => {
    const event = await createEventRecord({
      eventCode: "ADD-CONC-01",
      totalCapacity: 20,
      seatsAvailable: 20,
    });

    const addRequests = [
      request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ seats: 10 }),
      request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ seats: 15 }),
    ];
    const bookRequests = Array.from({ length: 4 }, () =>
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ tickets: 2 })
    );

    const responses = await Promise.all([...addRequests, ...bookRequests]);
    for (const res of responses.slice(0, 2)) {
      expect(res.status).toBe(200);
    }
    for (const res of responses.slice(2)) {
      expect(res.status).toBe(201);
    }

    const prisma = getPrismaClient();
    const persisted = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    const bookingsAgg = await prisma.booking.aggregate({
      where: { eventId: event.id, status: BookingStatus.CONFIRMED },
      _sum: { tickets: true },
    });
    const confirmedTickets = bookingsAgg._sum.tickets ?? 0;

    expect(confirmedTickets).toBe(8);
    expect(persisted.totalCapacity).toBe(45);
    expect(persisted.seatsAvailable).toBe(37);
    expect(persisted.totalCapacity - persisted.seatsAvailable).toBe(
      confirmedTickets
    );
  });
});
