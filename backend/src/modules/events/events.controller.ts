import type { Request, Response } from "express";
import { createEventSchema, listEventsQuerySchema } from "./events.schemas.js";
import { createEvent, listUpcomingEvents } from "./events.service.js";

export async function createEventHandler(
  req: Request,
  res: Response
): Promise<void> {
  const input = createEventSchema.parse(req.body);
  const event = await createEvent(input);

  res.status(201).json({ event });
}

export async function listEventsHandler(
  req: Request,
  res: Response
): Promise<void> {
  const query = listEventsQuerySchema.parse(req.query);
  const result = await listUpcomingEvents(query);

  res.status(200).json(result);
}
