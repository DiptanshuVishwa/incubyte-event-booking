import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { listMyBookingsHandler } from "./bookings.controller.js";

const bookingsRouter = Router();

bookingsRouter.get("/me", authenticate, listMyBookingsHandler);

export { bookingsRouter };
