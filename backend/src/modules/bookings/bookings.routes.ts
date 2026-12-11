import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import {
  cancelBookingHandler,
  listMyBookingsHandler,
} from "./bookings.controller.js";

const bookingsRouter = Router();

bookingsRouter.get("/me", authenticate, listMyBookingsHandler);
bookingsRouter.post("/:id/cancel", authenticate, cancelBookingHandler);

export { bookingsRouter };
