import { Router } from "express";
import { authenticate, requireAdmin } from "../../middleware/auth.js";
import {
  createEventHandler,
  listEventsHandler,
} from "./events.controller.js";

const eventsRouter = Router();

eventsRouter.post("/", authenticate, requireAdmin, createEventHandler);
eventsRouter.get("/", authenticate, listEventsHandler);

export { eventsRouter };
