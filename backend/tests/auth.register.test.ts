import bcrypt from "bcrypt";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { disconnectDatabase, getPrismaClient } from "../src/lib/prisma.js";
import { cleanDatabase } from "./helpers/db.js";

describe("POST /api/auth/register", () => {
  beforeEach(async () => {
    await cleanDatabase();
  });

  afterAll(async () => {
    await cleanDatabase();
    await disconnectDatabase();
  });

  it("registers a new user with USER role, hashes password, and omits passwordHash", async () => {
    const payload = {
      name: "Alice Johnson",
      email: "  Alice.Johnson@Example.COM ",
      password: "StrongPassword123!",
    };

    const response = await request(app).post("/api/auth/register").send(payload);

    expect(response.status).toBe(201);
    expect(response.body.user).toBeDefined();
    expect(response.body.user).toMatchObject({
      name: "Alice Johnson",
      email: "alice.johnson@example.com",
      role: "USER",
    });
    expect(response.body.user.id).toEqual(expect.any(String));
    expect(response.body.user.createdAt).toEqual(expect.any(String));
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(response.body.user.password).toBeUndefined();

    const prisma = getPrismaClient();
    const persisted = await prisma.user.findUnique({
      where: { email: "alice.johnson@example.com" },
    });

    expect(persisted).not.toBeNull();
    expect(persisted?.role).toBe("USER");
    expect(persisted?.passwordHash).not.toBe(payload.password);
    const passwordMatches = await bcrypt.compare(
      payload.password,
      persisted!.passwordHash
    );
    expect(passwordMatches).toBe(true);
  });

  it("rejects duplicate email even with different casing or surrounding spaces", async () => {
    await request(app).post("/api/auth/register").send({
      name: "First User",
      email: "duplicate@example.com",
      password: "StrongPassword123!",
    });

    const response = await request(app).post("/api/auth/register").send({
      name: "Second User",
      email: "  DUPLICATE@Example.COM ",
      password: "AnotherPassword123!",
    });

    expect(response.status).toBe(409);
    expect(response.body.error).toBeDefined();
    expect(response.body.error.message).toMatch(/already/i);
  });

  it("rejects invalid email addresses", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Bob",
      email: "not-an-email",
      password: "StrongPassword123!",
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBeDefined();
  });

  it("rejects missing required fields", async () => {
    const missingPassword = await request(app).post("/api/auth/register").send({
      name: "Bob",
      email: "bob@example.com",
    });
    expect(missingPassword.status).toBe(400);
    expect(missingPassword.body.error).toBeDefined();

    const missingEmail = await request(app).post("/api/auth/register").send({
      name: "Bob",
      password: "StrongPassword123!",
    });
    expect(missingEmail.status).toBe(400);
    expect(missingEmail.body.error).toBeDefined();

    const missingName = await request(app).post("/api/auth/register").send({
      email: "bob@example.com",
      password: "StrongPassword123!",
    });
    expect(missingName.status).toBe(400);
    expect(missingName.body.error).toBeDefined();
  });

  it("rejects weak or short passwords", async () => {
    const shortPassword = await request(app).post("/api/auth/register").send({
      name: "Bob",
      email: "bob@example.com",
      password: "short",
    });

    expect(shortPassword.status).toBe(400);
    expect(shortPassword.body.error).toBeDefined();
  });

  it("prevents public registration from assigning ADMIN role", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Attacker",
      email: "attacker@example.com",
      password: "StrongPassword123!",
      role: "ADMIN",
    });

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe("USER");

    const prisma = getPrismaClient();
    const persisted = await prisma.user.findUnique({
      where: { email: "attacker@example.com" },
    });
    expect(persisted?.role).toBe("USER");
  });
});
