import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { BookingStatus, UserRole } from "../generated/prisma/client.js";
import { app } from "../src/app.js";
import { disconnectDatabase, getPrismaClient } from "../src/lib/prisma.js";
import { createAuthenticatedUser } from "./helpers/auth.js";
import { cleanDatabase } from "./helpers/db.js";
import { createEventRecord } from "./helpers/events.js";

describe("POST /api/events/:id/book", () => {
  let userToken: string;
  let userId: string;
  let adminToken: string;
  let adminId: string;

  beforeEach(async () => {
    await cleanDatabase();
    const user = await createAuthenticatedUser({
      email: "buyer@example.com",
      role: UserRole.USER,
    });
    const admin = await createAuthenticatedUser({
      email: "admin@example.com",
      role: UserRole.ADMIN,
    });
    userToken = user.token;
    userId = user.id;
    adminToken = admin.token;
    adminId = admin.id;
  });

  afterAll(async () => {
    await cleanDatabase();
    await disconnectDatabase();
  });

  it("allows an authenticated USER to book tickets, calculates Decimal totalPrice, and decrements seatsAvailable", async () => {
    const event = await createEventRecord({
      eventCode: "BOOK-DEC-01",
      ticketPrice: "10.10",
      totalCapacity: 20,
      seatsAvailable: 20,
    });

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(response.status).toBe(201);
    expect(response.body.booking).toMatchObject({
      userId,
      eventId: event.id,
      tickets: 3,
      unitPriceAtBooking: "10.10",
      totalPrice: "30.30",
      status: BookingStatus.CONFIRMED,
    });
    expect(response.body.booking.id).toEqual(expect.any(String));
    expect(response.body.booking.bookedAt).toEqual(expect.any(String));

    const prisma = getPrismaClient();
    const updatedEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(updatedEvent?.seatsAvailable).toBe(17);

    const persistedBooking = await prisma.booking.findUnique({
      where: { id: response.body.booking.id },
    });
    expect(persistedBooking).not.toBeNull();
    expect(persistedBooking?.unitPriceAtBooking.toFixed(2)).toBe("10.10");
    expect(persistedBooking?.totalPrice.toFixed(2)).toBe("30.30");
  });

  it("allows an ADMIN to book tickets as well", async () => {
    const event = await createEventRecord({
      eventCode: "BOOK-ADMIN-01",
      ticketPrice: "250.00",
      totalCapacity: 10,
      seatsAvailable: 10,
    });

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body.booking.userId).toBe(adminId);
    expect(response.body.booking.totalPrice).toBe("500.00");
  });

  it("rejects unauthenticated booking requests with 401", async () => {
    const event = await createEventRecord({ eventCode: "BOOK-UNAUTH" });

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 1 });

    expect(response.status).toBe(401);
  });

  it("returns 400 for invalid event ID and 404 for nonexistent event", async () => {
    const invalidIdRes = await request(app)
      .post("/api/events/not-a-uuid/book")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(invalidIdRes.status).toBe(400);

    const nonexistentRes = await request(app)
      .post("/api/events/11111111-1111-4111-8111-111111111111/book")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(nonexistentRes.status).toBe(404);
  });

  it("rejects missing, zero, negative, fractional, or non-integer ticket counts with 400", async () => {
    const event = await createEventRecord({ eventCode: "BOOK-VAL-01" });

    for (const payload of [
      {},
      { tickets: 0 },
      { tickets: -2 },
      { tickets: 1.5 },
      { tickets: "2" },
    ]) {
      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send(payload);
      expect(response.status).toBe(400);
    }
  });

  it("rejects bookings when seats are insufficient or sold out", async () => {
    const limited = await createEventRecord({
      eventCode: "BOOK-LIMIT-01",
      totalCapacity: 10,
      seatsAvailable: 3,
    });

    const insufficientRes = await request(app)
      .post(`/api/events/${limited.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 4 });
    expect(insufficientRes.status).toBe(409);

    const soldOut = await createEventRecord({
      eventCode: "BOOK-SOLDOUT-01",
      totalCapacity: 10,
      seatsAvailable: 0,
    });

    const soldOutRes = await request(app)
      .post(`/api/events/${soldOut.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(soldOutRes.status).toBe(409);
  });

  it("rejects bookings for past or already-started events", async () => {
    const pastEvent = await createEventRecord({
      eventCode: "BOOK-PAST-01",
      dateTime: new Date(Date.now() - 60 * 1000),
      totalCapacity: 10,
      seatsAvailable: 10,
    });

    const response = await request(app)
      .post(`/api/events/${pastEvent.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });

    expect(response.status).toBe(409);

    const prisma = getPrismaClient();
    const persisted = await prisma.event.findUnique({
      where: { id: pastEvent.id },
    });
    expect(persisted?.seatsAvailable).toBe(10);
  });

  it("handles the exact available-seat boundary and blocks subsequent bookings", async () => {
    const event = await createEventRecord({
      eventCode: "BOOK-BOUNDARY-01",
      totalCapacity: 5,
      seatsAvailable: 5,
    });

    const exactRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 5 });
    expect(exactRes.status).toBe(201);

    const afterSoldOutRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(afterSoldOutRes.status).toBe(409);

    const prisma = getPrismaClient();
    const persisted = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(persisted?.seatsAvailable).toBe(0);
  });

  it("preserves historical booking prices when the event ticketPrice changes later", async () => {
    const event = await createEventRecord({
      eventCode: "BOOK-PRICE-HIST",
      ticketPrice: "100.00",
      totalCapacity: 10,
      seatsAvailable: 10,
    });

    const bookingRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookingRes.status).toBe(201);
    expect(bookingRes.body.booking.unitPriceAtBooking).toBe("100.00");
    expect(bookingRes.body.booking.totalPrice).toBe("200.00");

    const updatePriceRes = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ticketPrice: "250.00" });
    expect(updatePriceRes.status).toBe(200);

    const prisma = getPrismaClient();
    const persistedBooking = await prisma.booking.findUnique({
      where: { id: bookingRes.body.booking.id },
    });
    expect(persistedBooking?.unitPriceAtBooking.toFixed(2)).toBe("100.00");
    expect(persistedBooking?.totalPrice.toFixed(2)).toBe("200.00");
  });

  it("prevents overselling when concurrent booking requests compete for the last seats", async () => {
    const event = await createEventRecord({
      eventCode: "BOOK-CONC-01",
      ticketPrice: "150.00",
      totalCapacity: 3,
      seatsAvailable: 3,
    });

    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set("Authorization", `Bearer ${userToken}`)
          .send({ tickets: 1 })
      )
    );

    const successes = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(successes).toHaveLength(3);
    expect(conflicts).toHaveLength(7);

    const prisma = getPrismaClient();
    const persistedEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(persistedEvent?.seatsAvailable).toBe(0);

    const bookingCount = await prisma.booking.count({
      where: { eventId: event.id, status: BookingStatus.CONFIRMED },
    });
    expect(bookingCount).toBe(3);
  });

  it("preserves exact seat accounting when admin capacity updates run concurrently with bookings", async () => {
    const event = await createEventRecord({
      eventCode: "BOOK-CAP-CONC",
      ticketPrice: "100.00",
      totalCapacity: 20,
      seatsAvailable: 20,
    });

    const bookingRequests = Array.from({ length: 5 }, () =>
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ tickets: 2 })
    );
    const capacityUpdate = request(app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ totalCapacity: 30 });

    const results = await Promise.all([capacityUpdate, ...bookingRequests]);
    expect(results[0]!.status).toBe(200);
    for (const bookingRes of results.slice(1)) {
      expect(bookingRes.status).toBe(201);
    }

    const prisma = getPrismaClient();
    const persistedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    const bookingsAgg = await prisma.booking.aggregate({
      where: { eventId: event.id, status: BookingStatus.CONFIRMED },
      _sum: { tickets: true },
    });

    const confirmedTickets = bookingsAgg._sum.tickets ?? 0;
    expect(confirmedTickets).toBe(10);
    expect(persistedEvent.totalCapacity).toBe(30);
    expect(persistedEvent.totalCapacity - persistedEvent.seatsAvailable).toBe(
      confirmedTickets
    );
    expect(persistedEvent.seatsAvailable).toBe(20);
  });

  it("rejects booking if the event starts while the transaction is waiting for the Event row lock", async () => {
    const prisma = getPrismaClient();
    const eventStart = new Date(Date.now() + 400);
    const event = await createEventRecord({
      eventCode: "BOOK-LOCK-RACE",
      dateTime: eventStart,
      totalCapacity: 10,
      seatsAvailable: 10,
    });

    let resolveLockAcquired!: () => void;
    const lockAcquired = new Promise<void>((resolve) => {
      resolveLockAcquired = resolve;
    });

    const lockHolderPromise = prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "Event" WHERE "id" = ${event.id}::uuid FOR UPDATE
      `;
      resolveLockAcquired();
      await new Promise((resolve) => setTimeout(resolve, 900));
    });

    await lockAcquired;

    const bookingPromise = request(app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });

    const [, bookingResponse] = await Promise.all([
      lockHolderPromise,
      bookingPromise,
    ]);

    expect(bookingResponse.status).toBe(409);

    const persistedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(persistedEvent.seatsAvailable).toBe(10);

    const bookingCount = await prisma.booking.count({
      where: { eventId: event.id },
    });
    expect(bookingCount).toBe(0);
  });
});
