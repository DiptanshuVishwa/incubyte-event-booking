import { z } from "zod";
import { Prisma } from "../../../generated/prisma/client.js";

const MAX_DECIMAL_PRICE = new Prisma.Decimal("99999999.99");
const DECIMAL_PRICE_PATTERN = /^\d+(?:\.\d{1,2})?$/;
const IANA_TIMEZONE_PATTERN =
  /^[A-Za-z_]+\/[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)*$/;

export function normalizeEventCode(eventCode: string): string {
  return eventCode.trim().toUpperCase();
}

export function isValidIanaTimeZone(timeZone: string): boolean {
  if (timeZone !== "UTC" && !IANA_TIMEZONE_PATTERN.test(timeZone)) {
    return false;
  }

  try {
    new Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function parseDecimalPrice(value: unknown): Prisma.Decimal | null {
  let rawText: string;

  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) {
      return null;
    }
    rawText = String(value);
  } else if (typeof value === "string") {
    rawText = value.trim();
  } else {
    return null;
  }

  if (!DECIMAL_PRICE_PATTERN.test(rawText)) {
    return null;
  }

  const decimal = new Prisma.Decimal(rawText);
  if (decimal.isNegative() || decimal.greaterThan(MAX_DECIMAL_PRICE)) {
    return null;
  }

  return decimal;
}

export const nonEmptyTextSchema = (fieldLabel: string, maxLength = 150) =>
  z
    .string({ error: `${fieldLabel} is required` })
    .trim()
    .min(1, `${fieldLabel} is required`)
    .max(maxLength, `${fieldLabel} must not exceed ${maxLength} characters`);

export const eventCodeSchema = nonEmptyTextSchema("eventCode", 64).transform(
  normalizeEventCode
);

export const eventDateTimeSchema = z
  .iso.datetime({
    offset: true,
    error: "dateTime must be a valid ISO-8601 timestamp with timezone offset",
  })
  .transform((value) => new Date(value));

export const eventTimezoneSchema = z
  .string({ error: "timezone must be a valid IANA timezone" })
  .trim()
  .refine(isValidIanaTimeZone, "Invalid IANA timezone");

export const eventPriceSchema = z
  .unknown()
  .transform((value, ctx) => {
    const parsed = parseDecimalPrice(value);
    if (!parsed) {
      ctx.addIssue({
        code: "custom",
        message:
          "ticketPrice must be a non-negative decimal with up to 2 decimal places",
      });
      return z.NEVER;
    }
    return parsed;
  });

export const eventCapacitySchema = z
  .number({ error: "totalCapacity must be a positive integer" })
  .int("totalCapacity must be an integer")
  .positive("totalCapacity must be greater than 0");

export const eventIdParamSchema = z.object({
  id: z.uuid("Invalid event id"),
});

const eventBaseFields = {
  eventCode: eventCodeSchema,
  name: nonEmptyTextSchema("name", 150),
  venue: nonEmptyTextSchema("venue", 200),
  category: nonEmptyTextSchema("category", 80),
  dateTime: eventDateTimeSchema,
  ticketPrice: eventPriceSchema,
  totalCapacity: eventCapacitySchema,
};

export const createEventSchema = z.object({
  ...eventBaseFields,
  timezone: eventTimezoneSchema.default("Asia/Kolkata"),
});

export const updateEventSchema = z
  .object({
    ...eventBaseFields,
    timezone: eventTimezoneSchema,
  })
  .partial()
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    "At least one field must be provided for update"
  );

export const listEventsQuerySchema = z.object({
  page: z.coerce
    .number({ error: "page must be a positive integer" })
    .int("page must be an integer")
    .min(1, "page must be at least 1")
    .default(1),
  limit: z.coerce
    .number({ error: "limit must be a positive integer" })
    .int("limit must be an integer")
    .min(1, "limit must be at least 1")
    .max(100, "limit must not exceed 100")
    .default(20),
});

const isoDateOnlySchema = z.iso.date();
const isoDateTimeWithOffsetSchema = z.iso.datetime({ offset: true });

export interface ParsedDateBoundary {
  date: Date;
  exclusiveUpperBound: boolean;
}

export function parseSearchDateBoundary(
  value: string,
  bound: "from" | "to"
): ParsedDateBoundary | null {
  const trimmed = value.trim();

  if (isoDateOnlySchema.safeParse(trimmed).success) {
    const utcMidnight = new Date(`${trimmed}T00:00:00.000Z`);
    if (bound === "to") {
      const nextDayMidnight = new Date(
        Date.UTC(
          utcMidnight.getUTCFullYear(),
          utcMidnight.getUTCMonth(),
          utcMidnight.getUTCDate() + 1
        )
      );
      return { date: nextDayMidnight, exclusiveUpperBound: true };
    }
    return { date: utcMidnight, exclusiveUpperBound: false };
  }

  if (isoDateTimeWithOffsetSchema.safeParse(trimmed).success) {
    return { date: new Date(trimmed), exclusiveUpperBound: false };
  }

  return null;
}

const optionalSearchTextSchema = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

const optionalSearchPriceSchema = (field: string) =>
  z
    .string()
    .optional()
    .transform((value, ctx) => {
      if (value === undefined) {
        return undefined;
      }
      const parsed = parseDecimalPrice(value);
      if (!parsed) {
        ctx.addIssue({
          code: "custom",
          message: `${field} must be a non-negative decimal with up to 2 decimal places`,
        });
        return z.NEVER;
      }
      return parsed;
    });

const optionalSearchDateSchema = (bound: "from" | "to") =>
  z
    .string()
    .optional()
    .transform((value, ctx) => {
      if (value === undefined) {
        return undefined;
      }
      const parsed = parseSearchDateBoundary(value, bound);
      if (!parsed) {
        ctx.addIssue({
          code: "custom",
          message: `Invalid ${bound === "from" ? "dateFrom" : "dateTo"} format`,
        });
        return z.NEVER;
      }
      return parsed;
    });

export const searchEventsQuerySchema = listEventsQuerySchema
  .extend({
    name: optionalSearchTextSchema,
    venue: optionalSearchTextSchema,
    category: optionalSearchTextSchema,
    dateFrom: optionalSearchDateSchema("from"),
    dateTo: optionalSearchDateSchema("to"),
    minPrice: optionalSearchPriceSchema("minPrice"),
    maxPrice: optionalSearchPriceSchema("maxPrice"),
  })
  .superRefine((data, ctx) => {
    if (
      data.minPrice &&
      data.maxPrice &&
      data.minPrice.greaterThan(data.maxPrice)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["minPrice"],
        message: "minPrice cannot be greater than maxPrice",
      });
    }
  });

export const MAX_PG_INT = 2_147_483_647;

export const addSeatsSchema = z.object({
  seats: z
    .number({ error: "seats must be a positive integer" })
    .int("seats must be an integer")
    .positive("seats must be greater than 0")
    .max(MAX_PG_INT, `seats must not exceed ${MAX_PG_INT}`),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
