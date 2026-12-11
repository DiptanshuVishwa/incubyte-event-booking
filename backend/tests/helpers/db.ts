import { getPrismaClient } from "../../src/lib/prisma.js";

export function assertSafeTestDatabase(
  databaseUrl: string | undefined = process.env.DATABASE_URL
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
  if (!databaseName.endsWith("_test") || databaseName === "incubyte_booking") {
    throw new Error(
      `Refusing to run destructive test operations against non-test database "${databaseName}".`
    );
  }

  return databaseName;
}

export async function cleanDatabase(): Promise<void> {
  assertSafeTestDatabase();
  const prisma = getPrismaClient();
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}
