import express, { type Express } from "express";
import { errorHandler } from "./middleware/errorHandler.js";
import { apiRouter } from "./routes/index.js";

export function createApp(): Express {
  const app = express();

  app.use(express.json());
  app.use("/api", apiRouter);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export { app };
