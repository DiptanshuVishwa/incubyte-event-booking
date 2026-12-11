import { afterAll, describe, expect, it } from "vitest";
import { parseEnv } from "../src/config/env.js";
import {
  connectDatabase,
  disconnectDatabase,
  getPrismaClient,
  verifyDatabaseConnection,
} from "../src/lib/prisma.js";
import { assertSafeTestDatabase } from "./helpers/db.js";

describe("Environment config and Prisma 7 PostgreSQL connectivity", () => {
  afterAll(async () => {
    await disconnectDatabase();
  });

  it("validates required environment variables and applies defaults", () => {
    const config = parseEnv({
      DATABASE_URL: "postgresql://postgres:pass@localhost:5434/incubyte_booking_test",
      JWT_SECRET: "a_very_secure_test_secret_key_123456",
    });

    expect(config.DATABASE_URL).toBe(
      "postgresql://postgres:pass@localhost:5434/incubyte_booking_test"
    );
    expect(config.JWT_SECRET).toBe("a_very_secure_test_secret_key_123456");
    expect(config.JWT_EXPIRES_IN).toBe("1h");
    expect(config.PORT).toBe(5000);
  });

  it("throws a clear error when DATABASE_URL or JWT_SECRET is missing", () => {
    expect(() =>
      parseEnv({
        JWT_SECRET: "a_very_secure_test_secret_key_123456",
      })
    ).toThrow(/DATABASE_URL/);

    expect(() =>
      parseEnv({
        DATABASE_URL: "postgresql://postgres:pass@localhost:5434/incubyte_booking_test",
      })
    ).toThrow(/JWT_SECRET/);
  });

  it("returns a reusable singleton PrismaClient instance", () => {
    const clientA = getPrismaClient();
    const clientB = getPrismaClient();

    expect(clientA).toBe(clientB);
  });

  it("connects to PostgreSQL via PrismaPg adapter and verifies connectivity", async () => {
    await connectDatabase();
    const result = await verifyDatabaseConnection();

    expect(result.connected).toBe(true);
    expect(result.database).toBe("incubyte_booking_test");

    const prisma = getPrismaClient();
    const userCount = await prisma.user.count();
    expect(typeof userCount).toBe("number");
  });

  it("safely disconnects and reconnects without errors", async () => {
    await connectDatabase();
    await disconnectDatabase();
    await connectDatabase();

    const result = await verifyDatabaseConnection();
    expect(result.connected).toBe(true);
  });

  it("permits destructive test cleanup ONLY for exact database name incubyte_booking_test", () => {
    expect(
      assertSafeTestDatabase(
        "postgresql://postgres:pass@localhost:5434/incubyte_booking_test?schema=public"
      )
    ).toBe("incubyte_booking_test");

    const rejectedUrls: Array<string | undefined> = [
      undefined,
      "",
      "not-a-valid-url",
      "postgresql://postgres:pass@localhost:5434",
      "postgresql://postgres:pass@localhost:5434/",
      "postgresql://postgres:pass@localhost:5434/incubyte_booking?schema=public",
      "postgresql://postgres:pass@localhost:5434/incubyte_booking_test2?schema=public",
      "postgresql://postgres:pass@localhost:5434/another_project_test?schema=public",
      "postgresql://postgres:pass@localhost:5434/postgres",
    ];

    for (const url of rejectedUrls) {
      expect(() => assertSafeTestDatabase(url)).toThrow(
        /Refusing to run destructive test operations/
      );
    }
  });
});
