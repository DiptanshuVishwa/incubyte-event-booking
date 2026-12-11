import { Router } from "express";
import { authenticate, requireAdmin } from "../../middleware/auth.js";
import { createEventHandler } from "./events.controller.js";

const eventsRouter = Router();

eventsRouter.post("/", authenticate, requireAdmin, createEventHandler);

export { eventsRouter };
