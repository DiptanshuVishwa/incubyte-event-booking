import bcrypt from "bcrypt";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { UserRole } from "../generated/prisma/client.js";
import { app } from "../src/app.js";
import { disconnectDatabase, getPrismaClient } from "../src/lib/prisma.js";
import { parseAdminSeedEnv, seedAdmin } from "../src/scripts/seedAdmin.js";
import { cleanDatabase } from "./helpers/db.js";

describe("Controlled admin provisioning", () => {
  const validAdminEnv = {
    ADMIN_NAME: "Platform Admin",
    ADMIN_EMAIL: "  Admin@Example.COM ",
    ADMIN_PASSWORD: "AdminSuperPassword123!",
  };

  beforeEach(async () => {
    await cleanDatabase();
  });

  afterAll(async () => {
    await cleanDatabase();
    await disconnectDatabase();
  });

  it("validates required admin environment variables", () => {
    expect(() =>
      parseAdminSeedEnv({
        ADMIN_NAME: "Admin",
        ADMIN_EMAIL: "admin@example.com",
      })
    ).toThrow(/ADMIN_PASSWORD/);

    expect(() =>
      parseAdminSeedEnv({
        ADMIN_NAME: "Admin",
        ADMIN_EMAIL: "not-an-email",
        ADMIN_PASSWORD: "AdminSuperPassword123!",
      })
    ).toThrow(/ADMIN_EMAIL/);

    expect(() =>
      parseAdminSeedEnv({
        ADMIN_NAME: "Admin",
        ADMIN_EMAIL: "admin@example.com",
        ADMIN_PASSWORD: "short",
      })
    ).toThrow(/ADMIN_PASSWORD/);
  });

  it("creates an initial ADMIN user in PostgreSQL with a bcrypt-hashed password", async () => {
    const result = await seedAdmin(validAdminEnv);

    expect(result.created).toBe(true);
    expect(result.user).toMatchObject({
      name: "Platform Admin",
      email: "admin@example.com",
      role: UserRole.ADMIN,
    });
    expect((result.user as { passwordHash?: string }).passwordHash).toBeUndefined();

    const prisma = getPrismaClient();
    const persisted = await prisma.user.findUnique({
      where: { email: "admin@example.com" },
    });

    expect(persisted).not.toBeNull();
    expect(persisted?.role).toBe(UserRole.ADMIN);
    expect(persisted?.passwordHash).not.toBe(validAdminEnv.ADMIN_PASSWORD);
    const matches = await bcrypt.compare(
      validAdminEnv.ADMIN_PASSWORD,
      persisted!.passwordHash
    );
    expect(matches).toBe(true);
  });

  it("avoids creating duplicate admin records when executed repeatedly", async () => {
    const first = await seedAdmin(validAdminEnv);
    const second = await seedAdmin({
      ...validAdminEnv,
      ADMIN_EMAIL: "admin@example.com",
    });

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.user.id).toBe(first.user.id);

    const prisma = getPrismaClient();
    const count = await prisma.user.count({
      where: { email: "admin@example.com" },
    });
    expect(count).toBe(1);
  });

  it("refuses to silently promote an existing standard USER account", async () => {
    const prisma = getPrismaClient();
    await prisma.user.create({
      data: {
        name: "Regular User",
        email: "admin@example.com",
        passwordHash: await bcrypt.hash("UserPassword123!", 10),
        role: UserRole.USER,
      },
    });

    await expect(seedAdmin(validAdminEnv)).rejects.toThrow(
      /non-admin user already exists/i
    );
  });

  it("allows the provisioned admin to log in and access ADMIN-only endpoints", async () => {
    await seedAdmin(validAdminEnv);

    const loginResponse = await request(app).post("/api/auth/login").send({
      email: "admin@example.com",
      password: validAdminEnv.ADMIN_PASSWORD,
    });

    expect(loginResponse.status).toBe(200);
    expect(loginResponse.body.user.role).toBe("ADMIN");

    const usersResponse = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${loginResponse.body.token}`);

    expect(usersResponse.status).toBe(200);
    expect(usersResponse.body.users).toHaveLength(1);
  });

  it("provisions admin without requiring JWT_SECRET in runtime environment", async () => {
    await disconnectDatabase();
    const originalJwtSecret = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;

    try {
      const result = await seedAdmin(validAdminEnv);
      expect(result.created).toBe(true);
      expect(result.user.role).toBe(UserRole.ADMIN);
    } finally {
      if (originalJwtSecret !== undefined) {
        process.env.JWT_SECRET = originalJwtSecret;
      }
    }
  });
});
