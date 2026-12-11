import bcrypt from "bcrypt";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { UserRole } from "../generated/prisma/client.js";
import { app } from "../src/app.js";
import { getEnv } from "../src/config/env.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { authenticate, requireAdmin } from "../src/middleware/auth.js";
import { disconnectDatabase, getPrismaClient } from "../src/lib/prisma.js";
import { cleanDatabase } from "./helpers/db.js";

describe("Authentication and ADMIN authorization middleware", () => {
  beforeEach(async () => {
    await cleanDatabase();
  });

  afterAll(async () => {
    await cleanDatabase();
    await disconnectDatabase();
  });

  async function createAndLoginUser(
    email: string,
    role: UserRole
  ): Promise<{ id: string; token: string }> {
    const prisma = getPrismaClient();
    const password = "StrongPassword123!";
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name: role === UserRole.ADMIN ? "Admin User" : "Standard User",
        email,
        passwordHash,
        role,
      },
    });

    const loginResponse = await request(app).post("/api/auth/login").send({
      email,
      password,
    });

    expect(loginResponse.status).toBe(200);
    return {
      id: user.id,
      token: loginResponse.body.token as string,
    };
  }

  it("rejects missing token with 401", async () => {
    const response = await request(app).get("/api/users/me");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects malformed Authorization headers with 401", async () => {
    const basicAuth = await request(app)
      .get("/api/users/me")
      .set("Authorization", "Basic dXNlcjpwYXNz");
    expect(basicAuth.status).toBe(401);

    const emptyBearer = await request(app)
      .get("/api/users/me")
      .set("Authorization", "Bearer   ");
    expect(emptyBearer.status).toBe(401);
  });

  it("rejects invalid or tampered tokens with 401", async () => {
    const response = await request(app)
      .get("/api/users/me")
      .set("Authorization", "Bearer invalid.jwt.token");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects expired tokens with 401", async () => {
    const expiredToken = jwt.sign(
      { role: "USER" },
      getEnv().JWT_SECRET,
      {
        subject: "11111111-1111-4111-8111-111111111111",
        expiresIn: -5,
      }
    );

    const response = await request(app)
      .get("/api/users/me")
      .set("Authorization", `Bearer ${expiredToken}`);

    expect(response.status).toBe(401);
    expect(response.body.error.message).toMatch(/expired/i);
  });

  it("allows authenticated USER access to protected user route without exposing passwordHash", async () => {
    const { id, token } = await createAndLoginUser(
      "user@example.com",
      UserRole.USER
    );

    const response = await request(app)
      .get("/api/users/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      id,
      name: "Standard User",
      email: "user@example.com",
      role: "USER",
    });
    expect(response.body.user.passwordHash).toBeUndefined();
  });

  it("denies standard USER access to ADMIN-only routes with 403", async () => {
    const { token } = await createAndLoginUser(
      "standard@example.com",
      UserRole.USER
    );

    const response = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("allows ADMIN access to ADMIN-only routes and returns sanitized users", async () => {
    await createAndLoginUser("member@example.com", UserRole.USER);
    const { token: adminToken } = await createAndLoginUser(
      "admin@example.com",
      UserRole.ADMIN
    );

    const response = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.users)).toBe(true);
    expect(response.body.users).toHaveLength(2);
    for (const user of response.body.users) {
      expect(user.passwordHash).toBeUndefined();
    }
  });

  it("returns 401 when requireAdmin runs without an authenticated user on request", async () => {
    const testApp = express();
    testApp.get("/admin-only", requireAdmin, (_req, res) => {
      res.status(200).json({ ok: true });
    });
    testApp.get(
      "/protected-admin",
      authenticate,
      requireAdmin,
      (_req, res) => {
        res.status(200).json({ ok: true });
      }
    );
    testApp.use(errorHandler);

    const noUserRes = await request(testApp).get("/admin-only");
    expect(noUserRes.status).toBe(401);

    const unauthRes = await request(testApp).get("/protected-admin");
    expect(unauthRes.status).toBe(401);
  });
});
