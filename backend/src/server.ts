import "dotenv/config";
import type { Server } from "node:http";
import { app } from "./app.js";
import { getEnv } from "./config/env.js";
import {
  connectDatabase,
  disconnectDatabase,
  verifyDatabaseConnection,
} from "./lib/prisma.js";

async function startServer(): Promise<void> {
  const env = getEnv();

  await connectDatabase();
  const status = await verifyDatabaseConnection();
  console.log(`Connected to PostgreSQL database: ${status.database}`);

  const server: Server = app.listen(env.PORT, () => {
    console.log(`Server is running on port ${env.PORT}`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`Received ${signal}. Shutting down gracefully...`);
    server.close(async (closeErr) => {
      try {
        await disconnectDatabase();
        if (closeErr) {
          console.error("Error closing HTTP server:", closeErr);
          process.exit(1);
        }
        process.exit(0);
      } catch (disconnectErr) {
        console.error("Error disconnecting database:", disconnectErr);
        process.exit(1);
      }
    });
  };

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
}

startServer().catch(async (error: unknown) => {
  console.error("Failed to start server:", error);
  await disconnectDatabase();
  process.exit(1);
});
