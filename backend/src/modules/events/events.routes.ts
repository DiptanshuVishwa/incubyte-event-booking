import { Router } from "express";
import { authenticate, requireAdmin } from "../../middleware/auth.js";
import { bookTicketsHandler } from "../bookings/bookings.controller.js";
import {
  addSeatsHandler,
  createEventHandler,
  deleteEventHandler,
  listEventsHandler,
  searchEventsHandler,
  updateEventHandler,
} from "./events.controller.js";

const eventsRouter = Router();

eventsRouter.post("/", authenticate, requireAdmin, createEventHandler);
eventsRouter.get("/search", authenticate, searchEventsHandler);
eventsRouter.get("/", authenticate, listEventsHandler);
eventsRouter.post("/:id/book", authenticate, bookTicketsHandler);
eventsRouter.post("/:id/add-seats", authenticate, requireAdmin, addSeatsHandler);
eventsRouter.put("/:id", authenticate, requireAdmin, updateEventHandler);
eventsRouter.delete("/:id", authenticate, requireAdmin, deleteEventHandler);

export { eventsRouter };
