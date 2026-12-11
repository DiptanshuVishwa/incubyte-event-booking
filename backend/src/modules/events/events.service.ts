import { Prisma, type Event } from "../../../generated/prisma/client.js";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../lib/errors.js";
import { getPrismaClient } from "../../lib/prisma.js";
import type {
  CreateEventInput,
  ListEventsQuery,
  SearchEventsQuery,
  UpdateEventInput,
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

export async function updateEvent(
  id: string,
  input: UpdateEventInput
): Promise<EventResponse> {
  const prisma = getPrismaClient();

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.event.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError("Event not found");
      }

      if (input.eventCode !== undefined) {
        const duplicate = await tx.event.findFirst({
          where: {
            id: { not: id },
            eventCode: {
              equals: input.eventCode,
              mode: "insensitive",
            },
          },
          select: { id: true },
        });
        if (duplicate) {
          throw new ConflictError("An event with this eventCode already exists");
        }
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

  const duplicate = await prisma.event.findFirst({
    where: {
      eventCode: {
        equals: input.eventCode,
        mode: "insensitive",
      },
    },
    select: { id: true },
  });

  if (duplicate) {
    throw new ConflictError("An event with this eventCode already exists");
  }

  try {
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
