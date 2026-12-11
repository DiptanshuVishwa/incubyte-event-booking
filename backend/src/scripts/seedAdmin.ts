import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { UserRole } from "../../generated/prisma/client.js";
import { hashPassword } from "../lib/password.js";
import {
  connectDatabase,
  disconnectDatabase,
  getPrismaClient,
} from "../lib/prisma.js";
import {
  emailSchema,
  nameSchema,
  normalizeEmail,
  passwordSchema,
} from "../modules/auth/auth.schemas.js";
import {
  publicUserSelect,
  type PublicUser,
} from "../modules/users/users.service.js";

const adminSeedEnvSchema = z.object({
  ADMIN_NAME: nameSchema,
  ADMIN_EMAIL: emailSchema,
  ADMIN_PASSWORD: passwordSchema,
});

export type AdminSeedConfig = z.infer<typeof adminSeedEnvSchema>;

export interface SeedAdminResult {
  created: boolean;
  user: PublicUser;
}

export function parseAdminSeedEnv(
  rawEnv: Record<string, string | undefined>
): AdminSeedConfig {
  const result = adminSeedEnvSchema.safeParse(rawEnv);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid admin seed configuration: ${details}`);
  }

  return result.data;
}

export async function seedAdmin(
  rawEnv: Record<string, string | undefined> = process.env
): Promise<SeedAdminResult> {
  const config = parseAdminSeedEnv(rawEnv);
  const normalizedEmail = normalizeEmail(config.ADMIN_EMAIL);
  const prisma = getPrismaClient();

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: publicUserSelect,
  });

  if (existingUser) {
    if (existingUser.role !== UserRole.ADMIN) {
      throw new Error(
        `Cannot seed admin: a non-admin user already exists with email "${normalizedEmail}".`
      );
    }

    return {
      created: false,
      user: existingUser,
    };
  }

  const passwordHash = await hashPassword(config.ADMIN_PASSWORD);

  const createdAdmin = await prisma.user.create({
    data: {
      name: config.ADMIN_NAME,
      email: normalizedEmail,
      passwordHash,
      role: UserRole.ADMIN,
    },
    select: publicUserSelect,
  });

  return {
    created: true,
    user: createdAdmin,
  };
}

async function main(): Promise<void> {
  await connectDatabase();
  try {
    const result = await seedAdmin(process.env);
    if (result.created) {
      console.log(
        `Provisioned initial admin user (${result.user.email}, id=${result.user.id}).`
      );
    } else {
      console.log(
        `Admin user already exists (${result.user.email}, id=${result.user.id}). No changes made.`
      );
    }
  } finally {
    await disconnectDatabase();
  }
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  main().catch((error: unknown) => {
    console.error(
      "Admin provisioning failed:",
      error instanceof Error ? error.message : error
    );
    process.exit(1);
  });
}
