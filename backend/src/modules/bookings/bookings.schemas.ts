import { z } from "zod";

export const bookingIdParamSchema = z.object({
  id: z.uuid("Invalid booking id"),
});

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ error: "tickets must be a positive integer" })
    .int("tickets must be an integer")
    .positive("tickets must be greater than 0")
    .max(2_147_483_647, "tickets exceeds maximum allowed value"),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
