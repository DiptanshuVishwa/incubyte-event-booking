import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { UserRole } from "../generated/prisma/client.js";
import { app } from "../src/app.js";
import { disconnectDatabase } from "../src/lib/prisma.js";
import { createAuthenticatedUser } from "./helpers/auth.js";
import { cleanDatabase } from "./helpers/db.js";
import { createEventRecord } from "./helpers/events.js";

describe("GET /api/events", () => {
  let userToken: string;
  let adminToken: string;

  beforeEach(async () => {
    await cleanDatabase();
    const user = await createAuthenticatedUser({
      email: "user@example.com",
      role: UserRole.USER,
    });
    const admin = await createAuthenticatedUser({
      email: "admin@example.com",
      role: UserRole.ADMIN,
    });
    userToken = user.token;
    adminToken = admin.token;
  });

  afterAll(async () => {
    await cleanDatabase();
    await disconnectDatabase();
  });

  it("rejects unauthenticated requests with 401", async () => {
    const response = await request(app).get("/api/events");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("allows authenticated USER and ADMIN to list upcoming events sorted by dateTime ascending and excludes past events", async () => {
    const now = Date.now();
    const pastEvent = await createEventRecord({
      eventCode: "PAST-01",
      name: "Past Event",
      dateTime: new Date(now - 60 * 60 * 1000),
    });
    const laterUpcoming = await createEventRecord({
      eventCode: "UPCOMING-LATER",
      name: "Later Upcoming Event",
      dateTime: new Date(now + 48 * 60 * 60 * 1000),
    });
    const soonerUpcoming = await createEventRecord({
      eventCode: "UPCOMING-SOONER",
      name: "Sooner Upcoming Event",
      dateTime: new Date(now + 2 * 60 * 60 * 1000),
    });

    const userResponse = await request(app)
      .get("/api/events")
      .set("Authorization", `Bearer ${userToken}`);

    expect(userResponse.status).toBe(200);
    expect(userResponse.body.events).toHaveLength(2);
    expect(userResponse.body.events.map((e: { id: string }) => e.id)).toEqual([
      soonerUpcoming.id,
      laterUpcoming.id,
    ]);
    expect(
      userResponse.body.events.some(
        (e: { id: string }) => e.id === pastEvent.id
      )
    ).toBe(false);
    expect(userResponse.body.pagination).toEqual({
      page: 1,
      limit: 20,
      total: 2,
      totalPages: 1,
    });

    const adminResponse = await request(app)
      .get("/api/events")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(adminResponse.status).toBe(200);
    expect(adminResponse.body.events).toHaveLength(2);
  });

  it("returns an empty collection when no upcoming events exist", async () => {
    await createEventRecord({
      eventCode: "PAST-ONLY",
      dateTime: new Date(Date.now() - 24 * 60 * 60 * 1000),
    });

    const response = await request(app)
      .get("/api/events")
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.events).toEqual([]);
    expect(response.body.pagination).toEqual({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    });
  });

  it("supports sensible pagination and rejects invalid pagination parameters", async () => {
    const base = Date.now() + 60 * 60 * 1000;
    await createEventRecord({
      eventCode: "PAGE-01",
      dateTime: new Date(base + 1000),
    });
    const second = await createEventRecord({
      eventCode: "PAGE-02",
      dateTime: new Date(base + 2000),
    });
    await createEventRecord({
      eventCode: "PAGE-03",
      dateTime: new Date(base + 3000),
    });

    const page2 = await request(app)
      .get("/api/events?page=2&limit=1")
      .set("Authorization", `Bearer ${userToken}`);

    expect(page2.status).toBe(200);
    expect(page2.body.events).toHaveLength(1);
    expect(page2.body.events[0].id).toBe(second.id);
    expect(page2.body.pagination).toEqual({
      page: 2,
      limit: 1,
      total: 3,
      totalPages: 3,
    });

    const invalidPage = await request(app)
      .get("/api/events?page=0")
      .set("Authorization", `Bearer ${userToken}`);
    expect(invalidPage.status).toBe(400);

    const invalidLimit = await request(app)
      .get("/api/events?limit=500")
      .set("Authorization", `Bearer ${userToken}`);
    expect(invalidLimit.status).toBe(400);
  });
});
