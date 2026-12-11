import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { PrismaClient } from "../../generated/prisma/client.js";
import { getDatabaseEnv } from "../config/env.js";

let prismaClient: PrismaClient | null = null;
let pgPool: pg.Pool | null = null;

function createPrismaClient(): PrismaClient {
  const { DATABASE_URL } = getDatabaseEnv();
  pgPool = new pg.Pool({ connectionString: DATABASE_URL });
  const adapter = new PrismaPg(pgPool);
  return new PrismaClient({ adapter });
}

export function getPrismaClient(): PrismaClient {
  if (!prismaClient) {
    prismaClient = createPrismaClient();
  }
  return prismaClient;
}

export async function connectDatabase(): Promise<void> {
  const client = getPrismaClient();
  await client.$connect();
}

export async function disconnectDatabase(): Promise<void> {
  if (prismaClient) {
    await prismaClient.$disconnect();
    prismaClient = null;
  }
  if (pgPool) {
    await pgPool.end();
    pgPool = null;
  }
}

export async function verifyDatabaseConnection(): Promise<{
  connected: boolean;
  database: string;
}> {
  const client = getPrismaClient();
  const rows = await client.$queryRaw<Array<{ database: string }>>`
    SELECT current_database() AS database
  `;
  const row = rows[0];
  if (!row?.database) {
    throw new Error("Database connectivity check did not return a database name");
  }
  return {
    connected: true,
    database: row.database,
  };
}
