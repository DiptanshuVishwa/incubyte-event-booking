import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { UserRole } from "../generated/prisma/client.js";
import { app } from "../src/app.js";
import { disconnectDatabase } from "../src/lib/prisma.js";
import { createAuthenticatedUser } from "./helpers/auth.js";
import { cleanDatabase } from "./helpers/db.js";
import { createEventRecord } from "./helpers/events.js";

describe("GET /api/events/search", () => {
  let userToken: string;

  beforeEach(async () => {
    await cleanDatabase();
    const user = await createAuthenticatedUser({
      email: "searcher@example.com",
      role: UserRole.USER,
    });
    userToken = user.token;
  });

  afterAll(async () => {
    await cleanDatabase();
    await disconnectDatabase();
  });

  it("rejects unauthenticated search requests with 401", async () => {
    const response = await request(app).get("/api/events/search");
    expect(response.status).toBe(401);
  });

  it("filters independently by name, venue, and category with case-insensitive partial matching", async () => {
    const techConf = await createEventRecord({
      eventCode: "TECH-01",
      name: "Global TypeScript Summit",
      venue: "Bengaluru Convention Center",
      category: "Technology",
      dateTime: new Date("2027-06-10T10:00:00.000Z"),
    });
    const musicFest = await createEventRecord({
      eventCode: "MUSIC-01",
      name: "Indie Rock Night",
      venue: "Mumbai Amphitheatre",
      category: "Music",
      dateTime: new Date("2027-06-12T18:00:00.000Z"),
    });

    const byName = await request(app)
      .get("/api/events/search?name=typescript")
      .set("Authorization", `Bearer ${userToken}`);
    expect(byName.status).toBe(200);
    expect(byName.body.events.map((e: { id: string }) => e.id)).toEqual([
      techConf.id,
    ]);

    const byVenue = await request(app)
      .get("/api/events/search?venue=amphitheatre")
      .set("Authorization", `Bearer ${userToken}`);
    expect(byVenue.status).toBe(200);
    expect(byVenue.body.events.map((e: { id: string }) => e.id)).toEqual([
      musicFest.id,
    ]);

    const byCategory = await request(app)
      .get("/api/events/search?category=TECH")
      .set("Authorization", `Bearer ${userToken}`);
    expect(byCategory.status).toBe(200);
    expect(byCategory.body.events.map((e: { id: string }) => e.id)).toEqual([
      techConf.id,
    ]);
  });

  it("applies inclusive dateFrom and dateTo boundaries, including full day for date-only dateTo", async () => {
    const beforeDay = await createEventRecord({
      eventCode: "DATE-BEFORE",
      dateTime: new Date("2027-06-19T23:59:59.999Z"),
    });
    const startOfDay = await createEventRecord({
      eventCode: "DATE-START",
      dateTime: new Date("2027-06-20T00:00:00.000Z"),
    });
    const endOfDay = await createEventRecord({
      eventCode: "DATE-END",
      dateTime: new Date("2027-06-20T23:59:59.999Z"),
    });
    const nextDayMidnight = await createEventRecord({
      eventCode: "DATE-NEXT",
      dateTime: new Date("2027-06-21T00:00:00.000Z"),
    });

    const dayRange = await request(app)
      .get("/api/events/search?dateFrom=2027-06-20&dateTo=2027-06-20")
      .set("Authorization", `Bearer ${userToken}`);

    expect(dayRange.status).toBe(200);
    expect(dayRange.body.events.map((e: { id: string }) => e.id)).toEqual([
      startOfDay.id,
      endOfDay.id,
    ]);
    expect(
      dayRange.body.events.some(
        (e: { id: string }) => e.id === beforeDay.id || e.id === nextDayMidnight.id
      )
    ).toBe(false);

    const exactTimestampRange = await request(app)
      .get(
        "/api/events/search?dateFrom=2027-06-20T00:00:00.000Z&dateTo=2027-06-21T00:00:00.000Z"
      )
      .set("Authorization", `Bearer ${userToken}`);

    expect(exactTimestampRange.status).toBe(200);
    expect(
      exactTimestampRange.body.events.map((e: { id: string }) => e.id)
    ).toEqual([startOfDay.id, endOfDay.id, nextDayMidnight.id]);
  });

  it("applies inclusive minPrice and maxPrice boundaries", async () => {
    const cheap = await createEventRecord({
      eventCode: "PRICE-100",
      ticketPrice: "100.00",
      dateTime: new Date("2027-07-01T10:00:00.000Z"),
    });
    const mid = await createEventRecord({
      eventCode: "PRICE-250",
      ticketPrice: "250.50",
      dateTime: new Date("2027-07-02T10:00:00.000Z"),
    });
    const expensive = await createEventRecord({
      eventCode: "PRICE-500",
      ticketPrice: "500.00",
      dateTime: new Date("2027-07-03T10:00:00.000Z"),
    });

    const minOnly = await request(app)
      .get("/api/events/search?minPrice=250.50")
      .set("Authorization", `Bearer ${userToken}`);
    expect(minOnly.status).toBe(200);
    expect(minOnly.body.events.map((e: { id: string }) => e.id)).toEqual([
      mid.id,
      expensive.id,
    ]);

    const maxOnly = await request(app)
      .get("/api/events/search?maxPrice=250.50")
      .set("Authorization", `Bearer ${userToken}`);
    expect(maxOnly.status).toBe(200);
    expect(maxOnly.body.events.map((e: { id: string }) => e.id)).toEqual([
      cheap.id,
      mid.id,
    ]);

    const both = await request(app)
      .get("/api/events/search?minPrice=100&maxPrice=250.50")
      .set("Authorization", `Bearer ${userToken}`);
    expect(both.status).toBe(200);
    expect(both.body.events.map((e: { id: string }) => e.id)).toEqual([
      cheap.id,
      mid.id,
    ]);
  });

  it("combines multiple filters, excludes past events, and sorts by dateTime ascending", async () => {
    await createEventRecord({
      eventCode: "PAST-MATCH",
      name: "Jazz Festival",
      venue: "Blue Note Hall",
      category: "Music",
      ticketPrice: "300.00",
      dateTime: new Date(Date.now() - 24 * 60 * 60 * 1000),
    });
    const secondMatch = await createEventRecord({
      eventCode: "JAZZ-LATER",
      name: "Winter Jazz Gala",
      venue: "Blue Note Hall",
      category: "Music",
      ticketPrice: "350.00",
      dateTime: new Date("2027-08-15T19:00:00.000Z"),
    });
    const firstMatch = await createEventRecord({
      eventCode: "JAZZ-SOONER",
      name: "Summer Jazz Fest",
      venue: "Blue Note Hall",
      category: "Music",
      ticketPrice: "200.00",
      dateTime: new Date("2027-08-05T19:00:00.000Z"),
    });
    await createEventRecord({
      eventCode: "WRONG-PRICE",
      name: "VIP Jazz Night",
      venue: "Blue Note Hall",
      category: "Music",
      ticketPrice: "999.00",
      dateTime: new Date("2027-08-10T19:00:00.000Z"),
    });

    const response = await request(app)
      .get(
        "/api/events/search?name=jazz&venue=blue%20note&category=mus&dateFrom=2026-01-01&dateTo=2027-08-31&minPrice=150&maxPrice=400"
      )
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.events.map((e: { id: string }) => e.id)).toEqual([
      firstMatch.id,
      secondMatch.id,
    ]);
  });

  it("returns an empty collection when no events match", async () => {
    await createEventRecord({
      eventCode: "ONLY-ONE",
      name: "Comedy Show",
      dateTime: new Date("2027-09-01T19:00:00.000Z"),
    });

    const response = await request(app)
      .get("/api/events/search?name=nonexistent")
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.events).toEqual([]);
    expect(response.body.pagination.total).toBe(0);
  });

  it("rejects malformed dates, invalid prices, and minPrice > maxPrice with 400", async () => {
    const badDateFrom = await request(app)
      .get("/api/events/search?dateFrom=2027-02-30")
      .set("Authorization", `Bearer ${userToken}`);
    expect(badDateFrom.status).toBe(400);

    const badDateTo = await request(app)
      .get("/api/events/search?dateTo=not-a-date")
      .set("Authorization", `Bearer ${userToken}`);
    expect(badDateTo.status).toBe(400);

    const ambiguousLocalDate = await request(app)
      .get("/api/events/search?dateFrom=2027-06-20T10:00:00")
      .set("Authorization", `Bearer ${userToken}`);
    expect(ambiguousLocalDate.status).toBe(400);

    const badMinPrice = await request(app)
      .get("/api/events/search?minPrice=-5")
      .set("Authorization", `Bearer ${userToken}`);
    expect(badMinPrice.status).toBe(400);

    const badMaxPrice = await request(app)
      .get("/api/events/search?maxPrice=abc")
      .set("Authorization", `Bearer ${userToken}`);
    expect(badMaxPrice.status).toBe(400);

    const invertedRange = await request(app)
      .get("/api/events/search?minPrice=500&maxPrice=100")
      .set("Authorization", `Bearer ${userToken}`);
    expect(invertedRange.status).toBe(400);
  });
});
