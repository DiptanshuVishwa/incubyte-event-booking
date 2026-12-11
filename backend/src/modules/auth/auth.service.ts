import bcrypt from "bcrypt";
import { Prisma, UserRole } from "../../../generated/prisma/client.js";
import { ConflictError } from "../../lib/errors.js";
import { getPrismaClient } from "../../lib/prisma.js";
import { normalizeEmail, type RegisterInput } from "./auth.schemas.js";

const BCRYPT_SALT_ROUNDS = 10;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

export async function registerUser(input: RegisterInput): Promise<PublicUser> {
  const prisma = getPrismaClient();
  const normalizedEmail = normalizeEmail(input.email);

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (existingUser) {
    throw new ConflictError("Email is already registered");
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

  try {
    return await prisma.user.create({
      data: {
        name: input.name,
        email: normalizedEmail,
        passwordHash,
        // Public registration must always assign the standard USER role.
        role: UserRole.USER,
      },
      select: publicUserSelect,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ConflictError("Email is already registered");
    }
    throw error;
  }
}
