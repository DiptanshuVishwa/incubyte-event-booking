import jwt, { type SignOptions } from "jsonwebtoken";
import type { StringValue } from "ms";
import { UserRole } from "../../generated/prisma/client.js";
import { getEnv } from "../config/env.js";
import { UnauthorizedError } from "./errors.js";

export interface AuthTokenPayload {
  userId: string;
  role: UserRole;
}

const DURATION_PATTERN = /^\d+(ms|s|m|h|d|w|y)$/i;

function parseJwtExpiresIn(value: string): NonNullable<SignOptions["expiresIn"]> {
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }
  if (DURATION_PATTERN.test(trimmed)) {
    return trimmed as StringValue;
  }
  throw new Error(`Invalid JWT_EXPIRES_IN format: "${value}"`);
}

function isUserRole(value: unknown): value is UserRole {
  return value === UserRole.USER || value === UserRole.ADMIN;
}

export function signAuthToken(payload: AuthTokenPayload): string {
  const env = getEnv();
  const expiresIn = parseJwtExpiresIn(env.JWT_EXPIRES_IN);

  return jwt.sign({ role: payload.role }, env.JWT_SECRET, {
    subject: payload.userId,
    expiresIn,
  });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  const env = getEnv();

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);

    if (
      typeof decoded !== "object" ||
      decoded === null ||
      typeof decoded.sub !== "string" ||
      !isUserRole(decoded["role"])
    ) {
      throw new UnauthorizedError("Invalid authentication token");
    }

    return {
      userId: decoded.sub,
      role: decoded["role"],
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new UnauthorizedError("Authentication token has expired");
    }
    throw new UnauthorizedError("Invalid authentication token");
  }
}
