import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { getEnv } from "../src/config/env.js";
import { signAuthToken, verifyAuthToken } from "../src/lib/jwt.js";
import { disconnectDatabase } from "../src/lib/prisma.js";
import { cleanDatabase } from "./helpers/db.js";

describe("POST /api/auth/login and JWT verification", () => {
  const userPayload = {
    name: "Jane Doe",
    email: "jane.doe@example.com",
    password: "StrongPassword123!",
  };

  beforeEach(async () => {
    await cleanDatabase();
  });

  afterAll(async () => {
    await cleanDatabase();
    await disconnectDatabase();
  });

  it("logs in an existing user with normalized email and returns a verifiable JWT", async () => {
    const registerResponse = await request(app)
      .post("/api/auth/register")
      .send(userPayload);
    expect(registerResponse.status).toBe(201);

    const loginResponse = await request(app).post("/api/auth/login").send({
      email: "  JANE.DOE@Example.COM ",
      password: userPayload.password,
    });

    expect(loginResponse.status).toBe(200);
    expect(typeof loginResponse.body.token).toBe("string");
    expect(loginResponse.body.user).toMatchObject({
      id: registerResponse.body.user.id,
      name: userPayload.name,
      email: userPayload.email,
      role: "USER",
    });
    expect(loginResponse.body.user.passwordHash).toBeUndefined();

    const verified = verifyAuthToken(loginResponse.body.token);
    expect(verified).toEqual({
      userId: registerResponse.body.user.id,
      role: "USER",
    });

    const decoded = jwt.verify(
      loginResponse.body.token,
      getEnv().JWT_SECRET
    ) as jwt.JwtPayload;
    expect(decoded.exp).toBeTypeOf("number");
    expect(decoded.iat).toBeTypeOf("number");
    expect(decoded.exp!).toBeGreaterThan(decoded.iat!);
  });

  it("rejects incorrect password and unknown email with identical 401 responses", async () => {
    await request(app).post("/api/auth/register").send(userPayload);

    const wrongPasswordResponse = await request(app)
      .post("/api/auth/login")
      .send({
        email: userPayload.email,
        password: "WrongPassword123!",
      });

    const unknownEmailResponse = await request(app)
      .post("/api/auth/login")
      .send({
        email: "nonexistent@example.com",
        password: userPayload.password,
      });

    expect(wrongPasswordResponse.status).toBe(401);
    expect(unknownEmailResponse.status).toBe(401);
    expect(wrongPasswordResponse.body).toEqual(unknownEmailResponse.body);
    expect(wrongPasswordResponse.body.error.message).toBe(
      "Invalid email or password"
    );
  });

  it("rejects missing fields or invalid email format", async () => {
    const missingPassword = await request(app).post("/api/auth/login").send({
      email: userPayload.email,
    });
    expect(missingPassword.status).toBe(400);

    const missingEmail = await request(app).post("/api/auth/login").send({
      password: userPayload.password,
    });
    expect(missingEmail.status).toBe(400);

    const invalidEmail = await request(app).post("/api/auth/login").send({
      email: "invalid-email",
      password: userPayload.password,
    });
    expect(invalidEmail.status).toBe(400);
  });

  it("rejects expired, tampered, or wrongly-signed tokens", () => {
    const validToken = signAuthToken({
      userId: "11111111-1111-4111-8111-111111111111",
      role: "USER",
    });
    expect(verifyAuthToken(validToken)).toEqual({
      userId: "11111111-1111-4111-8111-111111111111",
      role: "USER",
    });

    const expiredToken = jwt.sign(
      { sub: "11111111-1111-4111-8111-111111111111", role: "USER" },
      getEnv().JWT_SECRET,
      { expiresIn: -10 }
    );
    expect(() => verifyAuthToken(expiredToken)).toThrow(/expired|invalid/i);

    const wrongSecretToken = jwt.sign(
      { sub: "11111111-1111-4111-8111-111111111111", role: "USER" },
      "completely_wrong_secret_1234567890",
      { expiresIn: "1h" }
    );
    expect(() => verifyAuthToken(wrongSecretToken)).toThrow(/invalid/i);

    expect(() => verifyAuthToken("not.a.valid.jwt")).toThrow(/invalid/i);
  });
});
