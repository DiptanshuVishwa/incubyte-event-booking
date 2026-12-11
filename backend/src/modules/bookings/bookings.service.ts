import { BookingStatus, type Booking } from "../../../generated/prisma/client.js";
import { ConflictError, NotFoundError } from "../../lib/errors.js";
import { getPrismaClient } from "../../lib/prisma.js";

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

export async function bookTickets(
  userId: string,
  eventId: string,
  tickets: number
): Promise<BookingResponse> {
  const prisma = getPrismaClient();

  const created = await prisma.$transaction(async (tx) => {
    const now = new Date();

    // Conditional atomic decrement acquires a row-level lock on Event in PostgreSQL
    // and prevents overselling across concurrent transactions.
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
