import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { BookingStatus, UserRole } from "../generated/prisma/client.js";
import { app } from "../src/app.js";
import { disconnectDatabase, getPrismaClient } from "../src/lib/prisma.js";
import { createAuthenticatedUser } from "./helpers/auth.js";
import { cleanDatabase } from "./helpers/db.js";
import { createBookingFixture, createEventRecord } from "./helpers/events.js";

describe("DELETE /api/events/:id", () => {
  let adminToken: string;
  let userToken: string;
  let userId: string;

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
    userId = user.id;
  });

  afterAll(async () => {
    await cleanDatabase();
    await disconnectDatabase();
  });

  it("allows an ADMIN to delete an event that has no bookings", async () => {
    const event = await createEventRecord({ eventCode: "DEL-FREE-01" });

    const response = await request(app)
      .delete(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.id).toBe(event.id);

    const prisma = getPrismaClient();
    const persisted = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(persisted).toBeNull();
  });

  it("rejects standard USER with 403 and unauthenticated requests with 401", async () => {
    const event = await createEventRecord({ eventCode: "DEL-AUTH-01" });

    const userRes = await request(app)
      .delete(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(userRes.status).toBe(403);

    const unauthRes = await request(app).delete(`/api/events/${event.id}`);
    expect(unauthRes.status).toBe(401);

    const prisma = getPrismaClient();
    const stillExists = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(stillExists).not.toBeNull();
  });

  it("returns 400 for invalid id format and 404 for a nonexistent event", async () => {
    const badIdRes = await request(app)
      .delete("/api/events/invalid-id")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(badIdRes.status).toBe(400);

    const nonexistentId = "11111111-1111-4111-8111-111111111111";
    const notFoundRes = await request(app)
      .delete(`/api/events/${nonexistentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(notFoundRes.status).toBe(404);
  });

  it("prevents deleting an event with confirmed bookings and preserves booking history", async () => {
    const event = await createEventRecord({
      eventCode: "DEL-BOOKED-01",
      totalCapacity: 50,
      seatsAvailable: 48,
    });
    const booking = await createBookingFixture({
      userId,
      eventId: event.id,
      tickets: 2,
      status: BookingStatus.CONFIRMED,
    });

    const response = await request(app)
      .delete(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CONFLICT");

    const prisma = getPrismaClient();
    const persistedEvent = await prisma.event.findUnique({
      where: { id: event.id },
    });
    const persistedBooking = await prisma.booking.findUnique({
      where: { id: booking.id },
    });
    expect(persistedEvent).not.toBeNull();
    expect(persistedBooking).toMatchObject({
      id: booking.id,
      userId,
      eventId: event.id,
      tickets: 2,
      status: BookingStatus.CONFIRMED,
    });
  });

  it("prevents deleting an event with cancelled booking history and preserves the historical record", async () => {
    const event = await createEventRecord({ eventCode: "DEL-HIST-01" });
    const booking = await createBookingFixture({
      userId,
      eventId: event.id,
      tickets: 3,
      status: BookingStatus.CANCELLED,
    });

    const response = await request(app)
      .delete(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(409);

    const prisma = getPrismaClient();
    const persistedBooking = await prisma.booking.findUnique({
      where: { id: booking.id },
    });
    expect(persistedBooking).not.toBeNull();
    expect(persistedBooking?.status).toBe(BookingStatus.CANCELLED);
  });
});
