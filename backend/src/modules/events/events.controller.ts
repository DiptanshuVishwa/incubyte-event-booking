import type { Request, Response } from "express";
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from "./events.schemas.js";
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
} from "./events.service.js";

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

export async function searchEventsHandler(
  req: Request,
  res: Response
): Promise<void> {
  const query = searchEventsQuerySchema.parse(req.query);
  const result = await searchEvents(query);

  res.status(200).json(result);
}

export async function updateEventHandler(
  req: Request,
  res: Response
): Promise<void> {
  const { id } = eventIdParamSchema.parse(req.params);
  const input = updateEventSchema.parse(req.body);
  const event = await updateEvent(id, input);

  res.status(200).json({ event });
}

export async function addSeatsHandler(
  req: Request,
  res: Response
): Promise<void> {
  const { id } = eventIdParamSchema.parse(req.params);
  const { seats } = addSeatsSchema.parse(req.body);
  const event = await addEventSeats(id, seats);

  res.status(200).json({ event });
}

export async function deleteEventHandler(
  req: Request,
  res: Response
): Promise<void> {
  const { id } = eventIdParamSchema.parse(req.params);
  await deleteEvent(id);

  res.status(200).json({
    id,
    message: "Event deleted successfully",
  });
}
