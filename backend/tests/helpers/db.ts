import { getPrismaClient } from "../../src/lib/prisma.js";

const ALLOWED_TEST_DATABASE_NAME = "incubyte_booking_test";

export function assertSafeTestDatabase(
  databaseUrl: string | undefined
): string {
  if (!databaseUrl) {
    throw new Error(
      "Refusing to run destructive test operations: DATABASE_URL is not defined."
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(databaseUrl);
  } catch {
    throw new Error(
      "Refusing to run destructive test operations: DATABASE_URL is not a valid URL."
    );
  }

  const databaseName = parsedUrl.pathname.replace(/^\//, "");
  if (databaseName !== ALLOWED_TEST_DATABASE_NAME) {
    throw new Error(
      `Refusing to run destructive test operations against database "${databaseName}". Only "${ALLOWED_TEST_DATABASE_NAME}" is permitted.`
    );
  }

  return databaseName;
}

export async function cleanDatabase(): Promise<void> {
  assertSafeTestDatabase(process.env.DATABASE_URL);
  const prisma = getPrismaClient();
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}
