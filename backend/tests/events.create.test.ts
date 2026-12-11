import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { UserRole } from "../generated/prisma/client.js";
import { app } from "../src/app.js";
import { disconnectDatabase, getPrismaClient } from "../src/lib/prisma.js";
import { createAuthenticatedUser } from "./helpers/auth.js";
import { cleanDatabase } from "./helpers/db.js";

describe("POST /api/events", () => {
  let adminToken: string;
  let userToken: string;

  const validEventPayload = {
    eventCode: "  tech-conf-2026  ",
    name: "Tech Conference 2026",
    venue: "Bengaluru International Centre",
    category: "Technology",
    dateTime: "2026-12-28T14:00:00.000Z",
    timezone: "Asia/Kolkata",
    ticketPrice: "1499.50",
    totalCapacity: 250,
  };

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

  it("allows an ADMIN to create an event, normalizes eventCode, and sets seatsAvailable = totalCapacity", async () => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...validEventPayload,
        seatsAvailable: 10,
      });

    expect(response.status).toBe(201);
    expect(response.body.event).toMatchObject({
      eventCode: "TECH-CONF-2026",
      name: "Tech Conference 2026",
      venue: "Bengaluru International Centre",
      category: "Technology",
      dateTime: "2026-12-28T14:00:00.000Z",
      timezone: "Asia/Kolkata",
      ticketPrice: "1499.50",
      totalCapacity: 250,
      seatsAvailable: 250,
    });
    expect(response.body.event.id).toEqual(expect.any(String));

    const prisma = getPrismaClient();
    const persisted = await prisma.event.findUnique({
      where: { eventCode: "TECH-CONF-2026" },
    });
    expect(persisted).not.toBeNull();
    expect(persisted?.seatsAvailable).toBe(250);
  });

  it("defaults timezone to Asia/Kolkata and accepts zero ticket price for free events", async () => {
    const { timezone: _omitted, ...withoutTimezone } = validEventPayload;

    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...withoutTimezone,
        eventCode: "FREE-MEETUP-01",
        ticketPrice: 0,
      });

    expect(response.status).toBe(201);
    expect(response.body.event.timezone).toBe("Asia/Kolkata");
    expect(response.body.event.ticketPrice).toBe("0.00");
  });

  it("rejects standard USER with 403", async () => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${userToken}`)
      .send(validEventPayload);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("rejects unauthenticated requests with 401", async () => {
    const response = await request(app)
      .post("/api/events")
      .send(validEventPayload);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects missing required fields with 400", async () => {
    const requiredFields = [
      "eventCode",
      "name",
      "venue",
      "category",
      "dateTime",
      "ticketPrice",
      "totalCapacity",
    ] as const;

    for (const field of requiredFields) {
      const partial = { ...validEventPayload };
      delete partial[field];

      const response = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send(partial);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("rejects invalid ticket prices", async () => {
    for (const invalidPrice of [-1, -0.01, "abc", "12.345", ""]) {
      const response = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          ...validEventPayload,
          ticketPrice: invalidPrice,
        });

      expect(response.status).toBe(400);
    }
  });

  it("rejects zero, negative, or non-integer capacity", async () => {
    for (const invalidCapacity of [0, -10, 12.5, "100"]) {
      const response = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          ...validEventPayload,
          totalCapacity: invalidCapacity,
        });

      expect(response.status).toBe(400);
    }
  });

  it("rejects invalid dates and invalid timezones", async () => {
    for (const invalidDate of [
      "not-a-date",
      "2026-02-30T10:00:00Z",
      "2026-12-28",
    ]) {
      const response = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          ...validEventPayload,
          dateTime: invalidDate,
        });

      expect(response.status).toBe(400);
    }

    for (const invalidTz of ["Invalid/Zone", "IST", ""]) {
      const response = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          ...validEventPayload,
          timezone: invalidTz,
        });

      expect(response.status).toBe(400);
    }
  });

  it("rejects duplicate and case-insensitive duplicate event codes with 409", async () => {
    const first = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...validEventPayload,
        eventCode: "CONF-UNIQUE-1",
      });
    expect(first.status).toBe(201);

    const exactDuplicate = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...validEventPayload,
        eventCode: "CONF-UNIQUE-1",
      });
    expect(exactDuplicate.status).toBe(409);

    const caseInsensitiveDuplicate = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...validEventPayload,
        eventCode: "  conf-unique-1  ",
      });
    expect(caseInsensitiveDuplicate.status).toBe(409);
  });
});
