import type { Request, Response } from "express";
import { UnauthorizedError } from "../../lib/errors.js";
import { eventIdParamSchema } from "../events/events.schemas.js";
import { bookingIdParamSchema, bookTicketsSchema } from "./bookings.schemas.js";
import {
  bookTickets,
  cancelBooking,
  getUserBookings,
} from "./bookings.service.js";

export async function bookTicketsHandler(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) {
    throw new UnauthorizedError("Authentication required");
  }

  const { id } = eventIdParamSchema.parse(req.params);
  const { tickets } = bookTicketsSchema.parse(req.body);
  const booking = await bookTickets(req.user.userId, id, tickets);

  res.status(201).json({ booking });
}

export async function listMyBookingsHandler(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) {
    throw new UnauthorizedError("Authentication required");
  }

  const bookings = await getUserBookings(req.user.userId);
  res.status(200).json({ bookings });
}

export async function cancelBookingHandler(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) {
    throw new UnauthorizedError("Authentication required");
  }

  const { id } = bookingIdParamSchema.parse(req.params);
  const booking = await cancelBooking(req.user.userId, id);

  res.status(200).json({ booking });
}
