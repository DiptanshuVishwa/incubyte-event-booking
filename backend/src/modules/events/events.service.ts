import { Prisma, type Event } from "../../../generated/prisma/client.js";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../lib/errors.js";
import { getPrismaClient } from "../../lib/prisma.js";
import {
  MAX_PG_INT,
  type CreateEventInput,
  type ListEventsQuery,
  type SearchEventsQuery,
  type UpdateEventInput,
} from "./events.schemas.js";

export interface EventResponse {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  timezone: string;
  ticketPrice: string;
  totalCapacity: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMetadata {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface EventListResult {
  events: EventResponse[];
  pagination: PaginationMetadata;
}

async function findPaginatedUpcomingEvents(
  additionalFilters: Prisma.EventWhereInput[],
  pagination: ListEventsQuery
): Promise<EventListResult> {
  const prisma = getPrismaClient();
  const where: Prisma.EventWhereInput = {
    AND: [{ dateTime: { gte: new Date() } }, ...additionalFilters],
  };
  const skip = (pagination.page - 1) * pagination.limit;

  const [events, total] = await Promise.all([
    prisma.event.findMany({
      where,
      orderBy: [{ dateTime: "asc" }, { createdAt: "asc" }],
      skip,
      take: pagination.limit,
    }),
    prisma.event.count({ where }),
  ]);

  return {
    events: events.map(serializeEvent),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / pagination.limit),
    },
  };
}

export async function listUpcomingEvents(
  query: ListEventsQuery
): Promise<EventListResult> {
  return findPaginatedUpcomingEvents([], query);
}

export async function searchEvents(
  query: SearchEventsQuery
): Promise<EventListResult> {
  const filters: Prisma.EventWhereInput[] = [];

  if (query.name) {
    filters.push({
      name: { contains: query.name, mode: "insensitive" },
    });
  }
  if (query.venue) {
    filters.push({
      venue: { contains: query.venue, mode: "insensitive" },
    });
  }
  if (query.category) {
    filters.push({
      category: { contains: query.category, mode: "insensitive" },
    });
  }
  if (query.dateFrom) {
    filters.push({
      dateTime: { gte: query.dateFrom.date },
    });
  }
  if (query.dateTo) {
    filters.push({
      dateTime: query.dateTo.exclusiveUpperBound
        ? { lt: query.dateTo.date }
        : { lte: query.dateTo.date },
    });
  }
  if (query.minPrice) {
    filters.push({
      ticketPrice: { gte: query.minPrice },
    });
  }
  if (query.maxPrice) {
    filters.push({
      ticketPrice: { lte: query.maxPrice },
    });
  }

  return findPaginatedUpcomingEvents(filters, {
    page: query.page,
    limit: query.limit,
  });
}

type EventDelegate = Prisma.TransactionClient["event"] | ReturnType<typeof getPrismaClient>["event"];

async function assertUniqueEventCode(
  eventRepo: EventDelegate,
  eventCode: string,
  excludeEventId?: string
): Promise<void> {
  const duplicate = await eventRepo.findFirst({
    where: {
      ...(excludeEventId !== undefined ? { id: { not: excludeEventId } } : {}),
      eventCode: {
        equals: eventCode,
        mode: "insensitive",
      },
    },
    select: { id: true },
  });

  if (duplicate) {
    throw new ConflictError("An event with this eventCode already exists");
  }
}

async function runWithUniqueEventCodeConflict<T>(
  operation: () => Promise<T>
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ConflictError("An event with this eventCode already exists");
    }
    throw error;
  }
}

export async function lockEventRow(
  tx: Prisma.TransactionClient,
  id: string
): Promise<void> {
  // Acquire a row-level lock before reading capacity/seats so concurrent
  // booking and admin capacity-update transactions serialize cleanly.
  await tx.$queryRaw`
    SELECT "id" FROM "Event" WHERE "id" = ${id}::uuid FOR UPDATE
  `;
}

export async function updateEvent(
  id: string,
  input: UpdateEventInput
): Promise<EventResponse> {
  const prisma = getPrismaClient();

  return runWithUniqueEventCodeConflict(async () => {
    const updated = await prisma.$transaction(async (tx) => {
      await lockEventRow(tx, id);

      const existing = await tx.event.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError("Event not found");
      }

      if (input.eventCode !== undefined) {
        await assertUniqueEventCode(tx.event, input.eventCode, id);
      }

      const data: Prisma.EventUpdateInput = {};
      if (input.eventCode !== undefined) data.eventCode = input.eventCode;
      if (input.name !== undefined) data.name = input.name;
      if (input.venue !== undefined) data.venue = input.venue;
      if (input.category !== undefined) data.category = input.category;
      if (input.dateTime !== undefined) data.dateTime = input.dateTime;
      if (input.timezone !== undefined) data.timezone = input.timezone;
      if (input.ticketPrice !== undefined) data.ticketPrice = input.ticketPrice;

      if (input.totalCapacity !== undefined) {
        const bookedTickets = existing.totalCapacity - existing.seatsAvailable;
        const nextSeatsAvailable = input.totalCapacity - bookedTickets;
        if (nextSeatsAvailable < 0) {
          throw new ValidationError(
            `totalCapacity cannot be reduced below already-booked tickets (${bookedTickets})`
          );
        }
        data.totalCapacity = input.totalCapacity;
        data.seatsAvailable = nextSeatsAvailable;
      }

      return tx.event.update({
        where: { id },
        data,
      });
    });

    return serializeEvent(updated);
  });
}

export function serializeEvent(event: Event): EventResponse {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime.toISOString(),
    timezone: event.timezone,
    ticketPrice: event.ticketPrice.toFixed(2),
    totalCapacity: event.totalCapacity,
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

export async function createEvent(
  input: CreateEventInput
): Promise<EventResponse> {
  const prisma = getPrismaClient();

  await assertUniqueEventCode(prisma.event, input.eventCode);

  return runWithUniqueEventCodeConflict(async () => {
    const created = await prisma.event.create({
      data: {
        eventCode: input.eventCode,
        name: input.name,
        venue: input.venue,
        category: input.category,
        dateTime: input.dateTime,
        timezone: input.timezone,
        ticketPrice: input.ticketPrice,
        totalCapacity: input.totalCapacity,
        seatsAvailable: input.totalCapacity,
      },
    });

    return serializeEvent(created);
  });
}

export async function deleteEvent(id: string): Promise<void> {
  const prisma = getPrismaClient();

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.event.findUnique({
        where: { id },
        select: { id: true },
      });

      if (!existing) {
        throw new NotFoundError("Event not found");
      }

      const bookingCount = await tx.booking.count({
        where: { eventId: id },
      });

      if (bookingCount > 0) {
        throw new ConflictError(
          "Cannot delete an event that has existing booking records"
        );
      }

      await tx.event.delete({ where: { id } });
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      throw new ConflictError(
        "Cannot delete an event that has existing booking records"
      );
    }
    throw error;
  }
}

export async function addEventSeats(
  id: string,
  seats: number
): Promise<EventResponse> {
  const prisma = getPrismaClient();

  const updated = await prisma.$transaction(async (tx) => {
    await lockEventRow(tx, id);

    const existing = await tx.event.findUnique({
      where: { id },
      select: { totalCapacity: true },
    });

    if (!existing) {
      throw new NotFoundError("Event not found");
    }

    if (seats > MAX_PG_INT - existing.totalCapacity) {
      throw new ValidationError(
        `Adding ${seats} seats would exceed maximum allowed capacity (${MAX_PG_INT})`
      );
    }

    return tx.event.update({
      where: { id },
      data: {
        totalCapacity: { increment: seats },
        seatsAvailable: { increment: seats },
      },
    });
  });

  return serializeEvent(updated);
}
