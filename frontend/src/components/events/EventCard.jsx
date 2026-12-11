import { useState } from "react";
import { CalendarDays, MapPin, Ticket } from "lucide-react";
import { formatPrice, formatEventDateTime, isEventSoldOut, isEventStarted } from "../../lib/format";
import EventImage from "./EventImage";

export default function EventCard({ event }) {
  const soldOut = isEventSoldOut(event);
  const started = isEventStarted(event);

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-base-800 bg-base-900 transition-all hover:border-base-700 hover:shadow-xl hover:shadow-black/30">
      <div className="aspect-[16/10] overflow-hidden">
        <EventImage event={event} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
      </div>
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-lg font-semibold leading-tight text-ink">
            {event.name}
          </h3>
          <span className="shrink-0 rounded-full border border-base-700 px-3 py-1 text-xs font-medium uppercase tracking-wide text-ink-dim">
            {event.category}
          </span>
        </div>
        <div className="mt-3 space-y-1.5 text-sm text-ink-dim">
          <p className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
            <span>{formatEventDateTime(event.dateTime, event.timezone)}</span>
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">{event.venue}</span>
          </p>
          <p className="flex items-center gap-2">
            <Ticket className="h-4 w-4 shrink-0" aria-hidden />
            <span>
              {soldOut ? "Sold out" : `${event.seatsAvailable} of ${event.totalCapacity} seats left`}
            </span>
          </p>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-base-800 pt-4">
          <span className="font-display text-lg font-semibold text-accent-500">
            {formatPrice(event.ticketPrice)}
          </span>
          {soldOut ? (
            <span className="rounded-full bg-base-800 px-4 py-2 text-sm font-medium text-ink-dim">
              Sold out
            </span>
          ) : started ? (
            <span className="rounded-full bg-base-800 px-4 py-2 text-sm font-medium text-ink-dim">
              Started
            </span>
          ) : (
            <span className="text-sm text-ink-dim">Tap to book</span>
          )}
        </div>
      </div>
    </article>
  );
}
