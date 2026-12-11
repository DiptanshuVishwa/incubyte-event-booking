import { UserRole } from "../../../generated/prisma/client.js";
import { UnauthorizedError } from "../../lib/errors.js";
import { getPrismaClient } from "../../lib/prisma.js";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

export async function getUserById(userId: string): Promise<PublicUser> {
  const prisma = getPrismaClient();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: publicUserSelect,
  });

  if (!user) {
    throw new UnauthorizedError("Authenticated user no longer exists");
  }

  return user;
}

export async function listUsers(): Promise<PublicUser[]> {
  const prisma = getPrismaClient();
  return prisma.user.findMany({
    select: publicUserSelect,
    orderBy: { createdAt: "asc" },
  });
}
