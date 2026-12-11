import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CalendarDays, MapPin, Ticket, BadgeCheck } from "lucide-react";
import { eventsApi } from "../lib/api";
import { extractErrorMessage } from "../lib/errors";
import { formatPrice, formatEventDateTime, isEventSoldOut, isEventStarted } from "../lib/format";
import EventImage from "../components/events/EventImage";
import ConfirmDialog from "../components/ConfirmDialog";
import { ErrorState, LoadingSkeleton } from "../components/StateViews";

async function findEventById(id) {
  let page = 1;

  while (true) {
    const result = await eventsApi.list({ page, limit: 100 });
    const found = (result.events || []).find((event) => event.id === id);
    if (found) return found;

    const totalPages = Number(result.pagination?.totalPages);
    if (!Number.isFinite(totalPages) || page >= totalPages) return null;
    page += 1;
  }
}

export default function EventDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [tickets, setTickets] = useState("1");
  const [ticketsError, setTicketsError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [booking, setBooking] = useState(false);
  const [bookingError, setBookingError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      setError("");
      try {
        const found = await findEventById(id);
        if (cancelled) return;
        if (found) {
          setEvent(found);
        } else {
          setError("Event not found. It may have been removed or already started.");
        }
      } catch (err) {
        if (!cancelled) setError(extractErrorMessage(err));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="skeleton mb-6 h-64 w-full rounded-2xl" />
        <LoadingSkeleton lines={4} />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <ErrorState message={error || "Event not found"} onRetry={() => setReloadKey((k) => k + 1)} />
      </div>
    );
  }

  const soldOut = isEventSoldOut(event);
  const started = isEventStarted(event);
  const canBook = !soldOut && !started;

  const ticketCount = Number(tickets);
  const totalPrice = Number.isInteger(ticketCount) && ticketCount > 0
    ? Number(event.ticketPrice) * ticketCount
    : null;

  const handleContinue = () => {
    setTicketsError("");
    setBookingError("");
    if (!Number.isInteger(ticketCount) || ticketCount < 1) {
      setTicketsError("Please choose at least 1 ticket.");
      return;
    }
    if (ticketCount > event.seatsAvailable) {
      setTicketsError(`Only ${event.seatsAvailable} seats available.`);
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmBooking = async () => {
    setBooking(true);
    setBookingError("");
    try {
      await eventsApi.book(event.id, ticketCount);
      setConfirmOpen(false);
      navigate("/bookings", { state: { bookingSuccess: true } });
    } catch (err) {
      setBookingError(extractErrorMessage(err, "Booking failed. Please try again."));
      setConfirmOpen(false);
    } finally {
      setBooking(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="overflow-hidden rounded-2xl border border-base-800 bg-base-900">
        <div className="aspect-[16/7] overflow-hidden">
          <EventImage event={event} className="h-full w-full object-cover" />
        </div>
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="rounded-full border border-base-700 px-3 py-1 text-xs font-medium uppercase tracking-wide text-ink-dim">
                {event.category}
              </span>
              <h1 className="mt-3 font-display text-3xl font-bold text-ink sm:text-4xl">
                {event.name}
              </h1>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase tracking-wide text-ink-dim">From</p>
              <p className="font-display text-2xl font-bold text-accent-500">
                {formatPrice(event.ticketPrice)}
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <p className="flex items-center gap-3 text-sm text-ink-dim">
              <CalendarDays className="h-5 w-5 shrink-0 text-accent-500" aria-hidden />
              {formatEventDateTime(event.dateTime, event.timezone)}
            </p>
            <p className="flex items-center gap-3 text-sm text-ink-dim">
              <MapPin className="h-5 w-5 shrink-0 text-accent-500" aria-hidden />
              {event.venue}
            </p>
            <p className="flex items-center gap-3 text-sm text-ink-dim">
              <Ticket className="h-5 w-5 shrink-0 text-accent-500" aria-hidden />
              {soldOut ? "Sold out" : `${event.seatsAvailable} of ${event.totalCapacity} seats available`}
            </p>
            <p className="flex items-center gap-3 text-sm text-ink-dim">
              <BadgeCheck className="h-5 w-5 shrink-0 text-accent-500" aria-hidden />
              Event code: {event.eventCode}
            </p>
          </div>

          {canBook ? (
            <div className="mt-8 rounded-xl border border-base-700 bg-base-850 p-5">
              <h2 className="font-display text-lg font-semibold text-ink">Book tickets</h2>
              {bookingError && (
                <div role="alert" className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                  {bookingError}
                </div>
              )}
              <div className="mt-4 flex flex-wrap items-end gap-4">
                <div>
                  <label htmlFor="ticket-count" className="mb-1.5 block text-sm font-medium text-ink">
                    Number of tickets
                  </label>
                  <input
                    id="ticket-count"
                    type="number"
                    min="1"
                    max={event.seatsAvailable}
                    value={tickets}
                    onChange={(e) => setTickets(e.target.value)}
                    className="w-28 rounded-lg border border-base-700 bg-base-900 px-3 py-2 text-ink focus:border-accent-500 focus:outline-none"
                  />
                </div>
                {totalPrice !== null && (
                  <div className="text-sm text-ink-dim">
                    Total: <span className="font-semibold text-ink">{formatPrice(totalPrice)}</span>
                  </div>
                )}
              </div>
              {ticketsError && <p className="mt-2 text-sm text-red-400">{ticketsError}</p>}
              <button
                onClick={handleContinue}
                className="mt-4 rounded-full bg-accent-500 px-8 py-3 font-semibold text-base-950 transition-colors hover:bg-accent-400"
              >
                Continue
              </button>
            </div>
          ) : (
            <div className="mt-8">
              <button
                disabled
                className="w-full cursor-not-allowed rounded-full bg-base-800 px-8 py-3 font-semibold text-ink-dim sm:w-auto"
              >
                {soldOut ? "Sold out" : "Event started"}
              </button>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm booking"
        message={`Book ${ticketCount} ticket${ticketCount > 1 ? "s" : ""} for ${event.name} — total ${formatPrice(totalPrice)}.`}
        confirmLabel="Confirm booking"
        busy={booking}
        onConfirm={handleConfirmBooking}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
