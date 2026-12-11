import type { Request, Response } from "express";
import { UnauthorizedError } from "../../lib/errors.js";
import { getUserById, listUsers } from "./users.service.js";

export async function getCurrentUserHandler(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) {
    throw new UnauthorizedError("Authentication required");
  }

  const user = await getUserById(req.user.userId);
  res.status(200).json({ user });
}

export async function listUsersHandler(
  _req: Request,
  res: Response
): Promise<void> {
  const users = await listUsers();
  res.status(200).json({ users });
}
