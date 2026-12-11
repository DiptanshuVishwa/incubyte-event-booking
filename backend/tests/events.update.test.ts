import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { UserRole } from "../generated/prisma/client.js";
import { app } from "../src/app.js";
import { disconnectDatabase, getPrismaClient } from "../src/lib/prisma.js";
import { createAuthenticatedUser } from "./helpers/auth.js";
import { cleanDatabase } from "./helpers/db.js";
import { createEventRecord } from "./helpers/events.js";

describe("PUT /api/events/:id", () => {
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

  it("allows an ADMIN to update an event and normalizes eventCode", async () => {
    const existing = await createEventRecord({
      eventCode: "ORIG-01",
      name: "Original Name",
      venue: "Old Venue",
      category: "Tech",
      dateTime: new Date("2027-06-15T10:00:00.000Z"),
      timezone: "Asia/Kolkata",
      ticketPrice: "500.00",
      totalCapacity: 100,
    });

    const response = await request(app)
      .put(`/api/events/${existing.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        eventCode: "  upd-01 ",
        name: "Updated Name",
        venue: "New Convention Hall",
        category: "Engineering",
        dateTime: "2027-07-20T15:30:00.000Z",
        timezone: "UTC",
        ticketPrice: "799.95",
        totalCapacity: 120,
      });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({
      id: existing.id,
      eventCode: "UPD-01",
      name: "Updated Name",
      venue: "New Convention Hall",
      category: "Engineering",
      dateTime: "2027-07-20T15:30:00.000Z",
      timezone: "UTC",
      ticketPrice: "799.95",
      totalCapacity: 120,
      seatsAvailable: 120,
    });
  });

  it("rejects standard USER with 403 and unauthenticated requests with 401", async () => {
    const existing = await createEventRecord({ eventCode: "AUTH-CHECK" });

    const userRes = await request(app)
      .put(`/api/events/${existing.id}`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ name: "Blocked Update" });
    expect(userRes.status).toBe(403);

    const unauthRes = await request(app)
      .put(`/api/events/${existing.id}`)
      .send({ name: "Blocked Update" });
    expect(unauthRes.status).toBe(401);
  });

  it("returns 400 for malformed UUID id and 404 for nonexistent event", async () => {
    const badIdRes = await request(app)
      .put("/api/events/not-a-valid-uuid")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Updated" });
    expect(badIdRes.status).toBe(400);

    const nonexistentId = "11111111-1111-4111-8111-111111111111";
    const notFoundRes = await request(app)
      .put(`/api/events/${nonexistentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Updated" });
    expect(notFoundRes.status).toBe(404);
  });

  it("rejects duplicate eventCode on another event (case-insensitive) with 409 while allowing same event's own code", async () => {
    const first = await createEventRecord({ eventCode: "EVT-FIRST" });
    const second = await createEventRecord({ eventCode: "EVT-SECOND" });

    const conflictRes = await request(app)
      .put(`/api/events/${second.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ eventCode: "  evt-first " });
    expect(conflictRes.status).toBe(409);

    const selfUpdateRes = await request(app)
      .put(`/api/events/${second.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ eventCode: "evt-second", name: "Renamed Second" });
    expect(selfUpdateRes.status).toBe(200);
    expect(selfUpdateRes.body.event.eventCode).toBe("EVT-SECOND");
    expect(selfUpdateRes.body.event.name).toBe("Renamed Second");
    expect(first.id).not.toBe(second.id);
  });

  it("rejects invalid price, capacity, date, timezone, and empty update payloads with 400", async () => {
    const existing = await createEventRecord({ eventCode: "VAL-UPD" });

    const invalidPayloads = [
      {},
      { ticketPrice: -5 },
      { ticketPrice: "12.345" },
      { totalCapacity: 0 },
      { totalCapacity: -1 },
      { totalCapacity: 10.5 },
      { dateTime: "invalid-date" },
      { timezone: "IST" },
    ];

    for (const payload of invalidPayloads) {
      const response = await request(app)
        .put(`/api/events/${existing.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send(payload);
      expect(response.status).toBe(400);
    }
  });

  it("preserves unspecified fields during partial update", async () => {
    const existing = await createEventRecord({
      eventCode: "PARTIAL-01",
      name: "Original Title",
      venue: "Original Venue",
      category: "Workshop",
      dateTime: new Date("2027-10-01T12:00:00.000Z"),
      timezone: "Asia/Kolkata",
      ticketPrice: "299.00",
      totalCapacity: 80,
      seatsAvailable: 50,
    });

    const response = await request(app)
      .put(`/api/events/${existing.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ venue: "Updated Venue" });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({
      id: existing.id,
      eventCode: "PARTIAL-01",
      name: "Original Title",
      venue: "Updated Venue",
      category: "Workshop",
      dateTime: "2027-10-01T12:00:00.000Z",
      timezone: "Asia/Kolkata",
      ticketPrice: "299.00",
      totalCapacity: 80,
      seatsAvailable: 50,
    });
  });

  it("preserves already-booked ticket count when increasing or decreasing capacity, and rejects reductions below booked tickets", async () => {
    // 100 totalCapacity, 60 seatsAvailable => 40 already booked tickets
    const existing = await createEventRecord({
      eventCode: "CAP-INV-01",
      totalCapacity: 100,
      seatsAvailable: 60,
    });

    // Increase capacity to 150 (+50) => seatsAvailable must become 110 (40 booked preserved)
    const increaseRes = await request(app)
      .put(`/api/events/${existing.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ totalCapacity: 150 });
    expect(increaseRes.status).toBe(200);
    expect(increaseRes.body.event.totalCapacity).toBe(150);
    expect(increaseRes.body.event.seatsAvailable).toBe(110);

    // Decrease capacity to 55 => seatsAvailable must become 15 (40 booked preserved)
    const decreaseRes = await request(app)
      .put(`/api/events/${existing.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ totalCapacity: 55 });
    expect(decreaseRes.status).toBe(200);
    expect(decreaseRes.body.event.totalCapacity).toBe(55);
    expect(decreaseRes.body.event.seatsAvailable).toBe(15);

    // Decrease capacity to exact booked count (40) => seatsAvailable becomes 0
    const boundaryRes = await request(app)
      .put(`/api/events/${existing.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ totalCapacity: 40 });
    expect(boundaryRes.status).toBe(200);
    expect(boundaryRes.body.event.totalCapacity).toBe(40);
    expect(boundaryRes.body.event.seatsAvailable).toBe(0);

    // Attempt to reduce capacity below already-booked tickets (39 < 40) => rejected
    const belowBookedRes = await request(app)
      .put(`/api/events/${existing.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ totalCapacity: 39 });
    expect(belowBookedRes.status).toBe(400);

    const prisma = getPrismaClient();
    const persisted = await prisma.event.findUnique({
      where: { id: existing.id },
    });
    expect(persisted?.totalCapacity).toBe(40);
    expect(persisted?.seatsAvailable).toBe(0);
  });
});
