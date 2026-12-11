import request from "supertest";
import { UserRole } from "../../generated/prisma/client.js";
import { app } from "../../src/app.js";
import { hashPassword } from "../../src/lib/password.js";
import { getPrismaClient } from "../../src/lib/prisma.js";

export interface TestAuthUser {
  id: string;
  email: string;
  role: UserRole;
  token: string;
}

export async function createAuthenticatedUser(options: {
  name?: string;
  email: string;
  password?: string;
  role?: UserRole;
}): Promise<TestAuthUser> {
  const prisma = getPrismaClient();
  const password = options.password ?? "StrongPassword123!";
  const role = options.role ?? UserRole.USER;
  const normalizedEmail = options.email.trim().toLowerCase();

  const user = await prisma.user.create({
    data: {
      name: options.name ?? (role === UserRole.ADMIN ? "Test Admin" : "Test User"),
      email: normalizedEmail,
      passwordHash: await hashPassword(password),
      role,
    },
  });

  const loginResponse = await request(app).post("/api/auth/login").send({
    email: normalizedEmail,
    password,
  });

  if (loginResponse.status !== 200 || typeof loginResponse.body.token !== "string") {
    throw new Error(`Failed to log in test user ${normalizedEmail}`);
  }

  return {
    id: user.id,
    email: user.email,
    role: user.role,
    token: loginResponse.body.token,
  };
}
