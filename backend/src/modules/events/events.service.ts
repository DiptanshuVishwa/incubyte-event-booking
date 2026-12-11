import { Prisma, type Event } from "../../../generated/prisma/client.js";
import { ConflictError } from "../../lib/errors.js";
import { getPrismaClient } from "../../lib/prisma.js";
import type {
  CreateEventInput,
  ListEventsQuery,
  SearchEventsQuery,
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
