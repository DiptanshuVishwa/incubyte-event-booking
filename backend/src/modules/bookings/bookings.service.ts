import {
  BookingStatus,
  type Booking,
  type Event,
} from "../../../generated/prisma/client.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../lib/errors.js";
import { getPrismaClient } from "../../lib/prisma.js";
import { lockEventRow } from "../events/events.service.js";

export interface BookingResponse {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPriceAtBooking: string;
  totalPrice: string;
  status: BookingStatus;
  bookedAt: string;
}

export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  timezone: string;
  ticketPrice: string;
}

export interface BookingWithEventResponse extends BookingResponse {
  event: BookingEventSummary;
}

export function serializeBooking(booking: Booking): BookingResponse {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    unitPriceAtBooking: booking.unitPriceAtBooking.toFixed(2),
    totalPrice: booking.totalPrice.toFixed(2),
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
  };
}

function serializeBookingEvent(
  event: Pick<
    Event,
    | "id"
    | "eventCode"
    | "name"
    | "venue"
    | "category"
    | "dateTime"
    | "timezone"
    | "ticketPrice"
  >
): BookingEventSummary {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime.toISOString(),
    timezone: event.timezone,
    ticketPrice: event.ticketPrice.toFixed(2),
  };
}

export async function bookTickets(
  userId: string,
  eventId: string,
  tickets: number
): Promise<BookingResponse> {
  const prisma = getPrismaClient();

  const created = await prisma.$transaction(async (tx) => {
    // Acquire Event row lock first so eligibility uses a post-lock timestamp.
    await lockEventRow(tx, eventId);
    const now = new Date();

    // Conditional atomic decrement prevents overselling across concurrent transactions.
    const updated = await tx.event.updateMany({
      where: {
        id: eventId,
        dateTime: { gt: now },
        seatsAvailable: { gte: tickets },
      },
      data: {
        seatsAvailable: { decrement: tickets },
      },
    });

    if (updated.count !== 1) {
      const event = await tx.event.findUnique({
        where: { id: eventId },
        select: { id: true, dateTime: true, seatsAvailable: true },
      });

      if (!event) {
        throw new NotFoundError("Event not found");
      }
      if (event.dateTime <= now) {
        throw new ConflictError(
          "Cannot book tickets for an event that has already started"
        );
      }
      throw new ConflictError("Insufficient seats available");
    }

    const lockedEvent = await tx.event.findUniqueOrThrow({
      where: { id: eventId },
      select: { ticketPrice: true },
    });

    const unitPriceAtBooking = lockedEvent.ticketPrice;
    const totalPrice = unitPriceAtBooking.mul(tickets);

    return tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        unitPriceAtBooking,
        totalPrice,
        status: BookingStatus.CONFIRMED,
      },
    });
  });

  return serializeBooking(created);
}

export async function getUserBookings(
  userId: string
): Promise<BookingWithEventResponse[]> {
  const prisma = getPrismaClient();

  const bookings = await prisma.booking.findMany({
    where: { userId },
    include: {
      event: {
        select: {
          id: true,
          eventCode: true,
          name: true,
          venue: true,
          category: true,
          dateTime: true,
          timezone: true,
          ticketPrice: true,
        },
      },
    },
    orderBy: [{ bookedAt: "desc" }, { id: "desc" }],
  });

  return bookings.map((booking) => ({
    ...serializeBooking(booking),
    event: serializeBookingEvent(booking.event),
  }));
}

export async function cancelBooking(
  userId: string,
  bookingId: string
): Promise<BookingResponse> {
  const prisma = getPrismaClient();

  const cancelled = await prisma.$transaction(async (tx) => {
    const existing = await tx.booking.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        userId: true,
        eventId: true,
        tickets: true,
      },
    });

    if (!existing) {
      throw new NotFoundError("Booking not found");
    }

    if (existing.userId !== userId) {
      throw new ForbiddenError("You are not authorized to cancel this booking");
    }

    // Lock the Event row before evaluating event start time with a fresh timestamp
    // so waiting for the lock cannot bypass the start-time cutoff.
    await lockEventRow(tx, existing.eventId);
    const now = new Date();

    const event = await tx.event.findUniqueOrThrow({
      where: { id: existing.eventId },
      select: { dateTime: true },
    });

    if (event.dateTime <= now) {
      throw new ConflictError(
        "Cannot cancel booking for an event that has already started"
      );
    }

    // Atomic state transition acquires a row lock on Booking so concurrent
    // cancellation requests cannot transition CONFIRMED -> CANCELLED twice.
    const transitioned = await tx.booking.updateMany({
      where: {
        id: bookingId,
        userId,
        status: BookingStatus.CONFIRMED,
      },
      data: {
        status: BookingStatus.CANCELLED,
      },
    });

    if (transitioned.count !== 1) {
      throw new ConflictError("Booking is already cancelled");
    }

    const restored = await tx.event.updateMany({
      where: {
        id: existing.eventId,
        dateTime: { gt: now },
      },
      data: {
        seatsAvailable: { increment: existing.tickets },
      },
    });

    if (restored.count !== 1) {
      throw new ConflictError(
        "Cannot cancel booking for an event that has already started"
      );
    }

    return tx.booking.findUniqueOrThrow({
      where: { id: bookingId },
    });
  });

  return serializeBooking(cancelled);
}
