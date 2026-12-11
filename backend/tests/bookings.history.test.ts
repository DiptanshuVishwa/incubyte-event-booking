import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { BookingStatus, UserRole } from "../generated/prisma/client.js";
import { app } from "../src/app.js";
import { disconnectDatabase, getPrismaClient } from "../src/lib/prisma.js";
import { createAuthenticatedUser } from "./helpers/auth.js";
import { cleanDatabase } from "./helpers/db.js";
import { createBookingFixture, createEventRecord } from "./helpers/events.js";

describe("GET /api/bookings/me", () => {
  let userToken: string;
  let userId: string;
  let otherUserToken: string;
  let otherUserId: string;
  let adminToken: string;

  beforeEach(async () => {
    await cleanDatabase();
    const user = await createAuthenticatedUser({
      email: "user@example.com",
      role: UserRole.USER,
    });
    const otherUser = await createAuthenticatedUser({
      email: "other@example.com",
      role: UserRole.USER,
    });
    const admin = await createAuthenticatedUser({
      email: "admin@example.com",
      role: UserRole.ADMIN,
    });
    userToken = user.token;
    userId = user.id;
    otherUserToken = otherUser.token;
    otherUserId = otherUser.id;
    adminToken = admin.token;
  });

  afterAll(async () => {
    await cleanDatabase();
    await disconnectDatabase();
  });

  it("rejects unauthenticated requests with 401", async () => {
    const response = await request(app).get("/api/bookings/me");
    expect(response.status).toBe(401);
  });

  it("returns an empty collection when the user has no bookings", async () => {
    const response = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.bookings).toEqual([]);
  });

  it("returns only the authenticated user's confirmed and cancelled bookings sorted newest first with event details and preserved prices", async () => {
    const firstEvent = await createEventRecord({
      eventCode: "HIST-EVT-1",
      name: "Cloud Native Day",
      venue: "Hall A",
      category: "Tech",
      ticketPrice: "100.00",
      dateTime: new Date("2027-07-01T10:00:00.000Z"),
    });
    const secondEvent = await createEventRecord({
      eventCode: "HIST-EVT-2",
      name: "Acoustic Evening",
      venue: "Hall B",
      category: "Music",
      ticketPrice: "250.00",
      dateTime: new Date("2027-07-05T19:00:00.000Z"),
    });

    // Older confirmed booking for user
    const olderBooking = await createBookingFixture({
      userId,
      eventId: firstEvent.id,
      tickets: 2,
      unitPriceAtBooking: "100.00",
      status: BookingStatus.CONFIRMED,
    });
    // Ensure distinct bookedAt timestamp ordering
    const prisma = getPrismaClient();
    await prisma.booking.update({
      where: { id: olderBooking.id },
      data: { bookedAt: new Date(Date.now() - 60_000) },
    });

    // Newer cancelled booking for user
    const newerBooking = await createBookingFixture({
      userId,
      eventId: secondEvent.id,
      tickets: 3,
      unitPriceAtBooking: "250.00",
      status: BookingStatus.CANCELLED,
    });

    // Another user's booking that must NOT be returned
    const otherBooking = await createBookingFixture({
      userId: otherUserId,
      eventId: firstEvent.id,
      tickets: 1,
      unitPriceAtBooking: "100.00",
      status: BookingStatus.CONFIRMED,
    });

    // Change firstEvent ticketPrice afterward to verify stored booking prices remain unchanged
    await request(app)
      .put(`/api/events/${firstEvent.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ticketPrice: "999.00" });

    const response = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.bookings).toHaveLength(2);
    expect(response.body.bookings.map((b: { id: string }) => b.id)).toEqual([
      newerBooking.id,
      olderBooking.id,
    ]);
    expect(
      response.body.bookings.some(
        (b: { id: string }) => b.id === otherBooking.id
      )
    ).toBe(false);

    expect(response.body.bookings[0]).toMatchObject({
      id: newerBooking.id,
      userId,
      eventId: secondEvent.id,
      tickets: 3,
      unitPriceAtBooking: "250.00",
      totalPrice: "750.00",
      status: BookingStatus.CANCELLED,
      event: {
        id: secondEvent.id,
        eventCode: "HIST-EVT-2",
        name: "Acoustic Evening",
        venue: "Hall B",
        category: "Music",
        timezone: "Asia/Kolkata",
      },
    });
    expect(response.body.bookings[1]).toMatchObject({
      id: olderBooking.id,
      userId,
      eventId: firstEvent.id,
      tickets: 2,
      unitPriceAtBooking: "100.00",
      totalPrice: "200.00",
      status: BookingStatus.CONFIRMED,
      event: {
        id: firstEvent.id,
        eventCode: "HIST-EVT-1",
        name: "Cloud Native Day",
        venue: "Hall A",
        category: "Tech",
      },
    });
    expect(response.body.bookings[0].user).toBeUndefined();

    // Verify the other user only sees their own booking
    const otherRes = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${otherUserToken}`);
    expect(otherRes.status).toBe(200);
    expect(otherRes.body.bookings.map((b: { id: string }) => b.id)).toEqual([
      otherBooking.id,
    ]);
  });
});
