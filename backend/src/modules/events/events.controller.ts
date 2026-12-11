import type { Request, Response } from "express";
import { createEventSchema } from "./events.schemas.js";
import { createEvent } from "./events.service.js";

export async function createEventHandler(
  req: Request,
  res: Response
): Promise<void> {
  const input = createEventSchema.parse(req.body);
  const event = await createEvent(input);

  res.status(201).json({ event });
}
