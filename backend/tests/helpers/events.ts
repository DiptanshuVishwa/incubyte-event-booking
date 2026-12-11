import {
  BookingStatus,
  Prisma,
  type Booking,
  type Event,
} from "../../generated/prisma/client.js";
import { getPrismaClient } from "../../src/lib/prisma.js";

export interface EventFixtureOverrides {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  dateTime?: Date;
  timezone?: string;
  ticketPrice?: string | number;
  totalCapacity?: number;
  seatsAvailable?: number;
}

let fixtureCounter = 0;

export async function createEventRecord(
  overrides: EventFixtureOverrides = {}
): Promise<Event> {
  const prisma = getPrismaClient();
  fixtureCounter += 1;

  const totalCapacity = overrides.totalCapacity ?? 100;
  const seatsAvailable = overrides.seatsAvailable ?? totalCapacity;
  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  return prisma.event.create({
    data: {
      eventCode: (overrides.eventCode ?? `EVT-FIX-${fixtureCounter}`).trim().toUpperCase(),
      name: overrides.name ?? `Sample Event ${fixtureCounter}`,
      venue: overrides.venue ?? "Main Auditorium",
      category: overrides.category ?? "Conference",
      dateTime: overrides.dateTime ?? futureDate,
      timezone: overrides.timezone ?? "Asia/Kolkata",
      ticketPrice: new Prisma.Decimal(String(overrides.ticketPrice ?? "500.00")),
      totalCapacity,
      seatsAvailable,
    },
  });
}

export async function createBookingFixture(options: {
  userId: string;
  eventId: string;
  tickets?: number;
  unitPriceAtBooking?: string;
  status?: BookingStatus;
}): Promise<Booking> {
  const prisma = getPrismaClient();
  const tickets = options.tickets ?? 2;
  const unitPrice = new Prisma.Decimal(options.unitPriceAtBooking ?? "500.00");
  const totalPrice = unitPrice.mul(tickets);

  return prisma.booking.create({
    data: {
      userId: options.userId,
      eventId: options.eventId,
      tickets,
      unitPriceAtBooking: unitPrice,
      totalPrice,
      status: options.status ?? BookingStatus.CONFIRMED,
    },
  });
}
