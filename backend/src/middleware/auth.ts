import type { NextFunction, Request, Response } from "express";
import { UserRole } from "../../generated/prisma/client.js";
import { ForbiddenError, UnauthorizedError } from "../lib/errors.js";
import { verifyAuthToken, type AuthTokenPayload } from "../lib/jwt.js";

export type AuthenticatedUser = AuthTokenPayload;

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthenticatedUser | undefined;
  }
}

function extractBearerToken(authorizationHeader: string | undefined): string {
  if (!authorizationHeader) {
    throw new UnauthorizedError("Authentication token is required");
  }

  const [scheme, token, ...rest] = authorizationHeader.trim().split(/\s+/);
  if (scheme !== "Bearer" || !token || rest.length > 0) {
    throw new UnauthorizedError("Invalid authorization header format");
  }

  return token;
}

export function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req.headers.authorization);
  req.user = verifyAuthToken(token);
  next();
}

export function requireRole(requiredRole: UserRole) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedError("Authentication required");
    }

    if (req.user.role !== requiredRole) {
      throw new ForbiddenError("Admin privileges required");
    }

    next();
  };
}

export const requireAdmin = requireRole(UserRole.ADMIN);
