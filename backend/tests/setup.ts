import dotenv from "dotenv";

dotenv.config();

process.env.NODE_ENV = "test";

if (!process.env.TEST_DATABASE_URL) {
  throw new Error(
    "TEST_DATABASE_URL must be configured before running tests so the development database is never targeted."
  );
}

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
