import { z } from "zod";
import { positivePgIntSchema } from "../events/events.schemas.js";

export const bookingIdParamSchema = z.object({
  id: z.uuid("Invalid booking id"),
});

export const bookTicketsSchema = z.object({
  tickets: positivePgIntSchema("tickets"),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
