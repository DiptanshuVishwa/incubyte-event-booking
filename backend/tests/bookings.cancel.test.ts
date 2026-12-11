import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { BookingStatus, UserRole } from "../generated/prisma/client.js";
import { app } from "../src/app.js";
import { disconnectDatabase, getPrismaClient } from "../src/lib/prisma.js";
import { createAuthenticatedUser } from "./helpers/auth.js";
import { cleanDatabase } from "./helpers/db.js";
import { createBookingFixture, createEventRecord } from "./helpers/events.js";

describe("POST /api/bookings/:id/cancel", () => {
  let ownerToken: string;
  let ownerId: string;
  let otherUserToken: string;

  beforeEach(async () => {
    await cleanDatabase();
    const owner = await createAuthenticatedUser({
      email: "owner@example.com",
      role: UserRole.USER,
    });
    const other = await createAuthenticatedUser({
      email: "other@example.com",
      role: UserRole.USER,
    });
    ownerToken = owner.token;
    ownerId = owner.id;
    otherUserToken = other.token;
  });

  afterAll(async () => {
    await cleanDatabase();
    await disconnectDatabase();
  });

  it("allows the booking owner to cancel a confirmed booking before the event starts and restores seats permanently", async () => {
    const event = await createEventRecord({
      eventCode: "CANCEL-OK-01",
      totalCapacity: 50,
      seatsAvailable: 46,
    });
    const booking = await createBookingFixture({
      userId: ownerId,
      eventId: event.id,
      tickets: 4,
      status: BookingStatus.CONFIRMED,
    });

    const response = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${ownerToken}`);

    expect(response.status).toBe(200);
    expect(response.body.booking).toMatchObject({
      id: booking.id,
      userId: ownerId,
      eventId: event.id,
      tickets: 4,
      status: BookingStatus.CANCELLED,
    });

    const prisma = getPrismaClient();
    const updatedEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(updatedEvent?.seatsAvailable).toBe(50);

    const persistedBooking = await prisma.booking.findUnique({
      where: { id: booking.id },
    });
    expect(persistedBooking).not.toBeNull();
    expect(persistedBooking?.status).toBe(BookingStatus.CANCELLED);
  });

  it("rejects unauthenticated cancellation requests with 401", async () => {
    const event = await createEventRecord({ eventCode: "CANCEL-UNAUTH" });
    const booking = await createBookingFixture({
      userId: ownerId,
      eventId: event.id,
      tickets: 1,
    });

    const response = await request(app).post(
      `/api/bookings/${booking.id}/cancel`
    );
    expect(response.status).toBe(401);
  });

  it("rejects cancellation by another user with 403 and preserves booking and seats", async () => {
    const event = await createEventRecord({
      eventCode: "CANCEL-WRONG-OWNER",
      totalCapacity: 20,
      seatsAvailable: 18,
    });
    const booking = await createBookingFixture({
      userId: ownerId,
      eventId: event.id,
      tickets: 2,
      status: BookingStatus.CONFIRMED,
    });

    const response = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${otherUserToken}`);

    expect(response.status).toBe(403);

    const prisma = getPrismaClient();
    const persistedBooking = await prisma.booking.findUnique({
      where: { id: booking.id },
    });
    const persistedEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(persistedBooking?.status).toBe(BookingStatus.CONFIRMED);
    expect(persistedEvent?.seatsAvailable).toBe(18);
  });

  it("returns 400 for malformed booking UUID and 404 for nonexistent booking", async () => {
    const badIdRes = await request(app)
      .post("/api/bookings/not-a-uuid/cancel")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(badIdRes.status).toBe(400);

    const notFoundRes = await request(app)
      .post("/api/bookings/11111111-1111-4111-8111-111111111111/cancel")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(notFoundRes.status).toBe(404);
  });

  it("rejects cancelling an already-cancelled booking with 409 without restoring seats again", async () => {
    const event = await createEventRecord({
      eventCode: "CANCEL-TWICE",
      totalCapacity: 30,
      seatsAvailable: 27,
    });
    const booking = await createBookingFixture({
      userId: ownerId,
      eventId: event.id,
      tickets: 3,
      status: BookingStatus.CANCELLED,
    });

    const response = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${ownerToken}`);

    expect(response.status).toBe(409);

    const prisma = getPrismaClient();
    const persistedEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(persistedEvent?.seatsAvailable).toBe(27);
  });

  it("rejects cancelling a booking for a past or already-started event", async () => {
    const pastEvent = await createEventRecord({
      eventCode: "CANCEL-PAST",
      dateTime: new Date(Date.now() - 60_000),
      totalCapacity: 30,
      seatsAvailable: 28,
    });
    const pastBooking = await createBookingFixture({
      userId: ownerId,
      eventId: pastEvent.id,
      tickets: 2,
      status: BookingStatus.CONFIRMED,
    });

    const pastRes = await request(app)
      .post(`/api/bookings/${pastBooking.id}/cancel`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(pastRes.status).toBe(409);

    const startedEvent = await createEventRecord({
      eventCode: "CANCEL-NOW",
      dateTime: new Date(Date.now()),
      totalCapacity: 30,
      seatsAvailable: 28,
    });
    const startedBooking = await createBookingFixture({
      userId: ownerId,
      eventId: startedEvent.id,
      tickets: 2,
      status: BookingStatus.CONFIRMED,
    });

    const startedRes = await request(app)
      .post(`/api/bookings/${startedBooking.id}/cancel`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(startedRes.status).toBe(409);

    const prisma = getPrismaClient();
    const persistedPastBooking = await prisma.booking.findUnique({
      where: { id: pastBooking.id },
    });
    const persistedPastEvent = await prisma.event.findUnique({
      where: { id: pastEvent.id },
    });
    expect(persistedPastBooking?.status).toBe(BookingStatus.CONFIRMED);
    expect(persistedPastEvent?.seatsAvailable).toBe(28);
  });

  it("prevents double seat restoration under concurrent cancellation requests", async () => {
    const event = await createEventRecord({
      eventCode: "CANCEL-CONC-01",
      totalCapacity: 20,
      seatsAvailable: 15,
    });
    const booking = await createBookingFixture({
      userId: ownerId,
      eventId: event.id,
      tickets: 5,
      status: BookingStatus.CONFIRMED,
    });

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/bookings/${booking.id}/cancel`)
          .set("Authorization", `Bearer ${ownerToken}`)
      )
    );

    const successes = responses.filter((r) => r.status === 200);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(4);

    const prisma = getPrismaClient();
    const persistedEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    const persistedBooking = await prisma.booking.findUnique({
      where: { id: booking.id },
    });
    expect(persistedEvent?.seatsAvailable).toBe(20);
    expect(persistedBooking?.status).toBe(BookingStatus.CANCELLED);
  });

  it("rolls back status update if seat restoration violates database integrity constraints", async () => {
    // Event already has seatsAvailable == totalCapacity, so restoring 3 tickets
    // violates PostgreSQL CHECK ("seatsAvailable" <= "totalCapacity") and must roll back
    // the CONFIRMED -> CANCELLED transition atomically.
    const event = await createEventRecord({
      eventCode: "CANCEL-ROLLBACK",
      totalCapacity: 10,
      seatsAvailable: 10,
    });
    const booking = await createBookingFixture({
      userId: ownerId,
      eventId: event.id,
      tickets: 3,
      status: BookingStatus.CONFIRMED,
    });

    const response = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${ownerToken}`);

    expect(response.status).toBeGreaterThanOrEqual(400);

    const prisma = getPrismaClient();
    const persistedBooking = await prisma.booking.findUnique({
      where: { id: booking.id },
    });
    const persistedEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(persistedBooking?.status).toBe(BookingStatus.CONFIRMED);
    expect(persistedEvent?.seatsAvailable).toBe(10);
  });

  it("rejects cancellation if the event starts while waiting for the Event row lock", async () => {
    const prisma = getPrismaClient();
    const eventStart = new Date(Date.now() + 400);
    const event = await createEventRecord({
      eventCode: "CANCEL-LOCK-RACE",
      dateTime: eventStart,
      totalCapacity: 10,
      seatsAvailable: 8,
    });
    const booking = await createBookingFixture({
      userId: ownerId,
      eventId: event.id,
      tickets: 2,
      status: BookingStatus.CONFIRMED,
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

    const cancelPromise = request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${ownerToken}`);

    const [, cancelResponse] = await Promise.all([
      lockHolderPromise,
      cancelPromise,
    ]);

    expect(cancelResponse.status).toBe(409);

    const persistedBooking = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    const persistedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(persistedBooking.status).toBe(BookingStatus.CONFIRMED);
    expect(persistedEvent.seatsAvailable).toBe(8);
  });
});
