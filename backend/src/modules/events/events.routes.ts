import { Router } from "express";
import { authenticate, requireAdmin } from "../../middleware/auth.js";
import {
  createEventHandler,
  listEventsHandler,
  searchEventsHandler,
  updateEventHandler,
} from "./events.controller.js";

const eventsRouter = Router();

eventsRouter.post("/", authenticate, requireAdmin, createEventHandler);
eventsRouter.get("/search", authenticate, searchEventsHandler);
eventsRouter.get("/", authenticate, listEventsHandler);
eventsRouter.put("/:id", authenticate, requireAdmin, updateEventHandler);

export { eventsRouter };
