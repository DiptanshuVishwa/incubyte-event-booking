import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CalendarDays, MapPin, Ticket, ArrowRight } from "lucide-react";
import { bookingsApi } from "../lib/api";
import { extractErrorMessage } from "../lib/errors";
import { formatPrice, formatEventDateTime, isEventStarted } from "../lib/format";
import ConfirmDialog from "../components/ConfirmDialog";
import { EmptyState, ErrorState, LoadingSkeleton } from "../components/StateViews";

export default function MyBookingsPage() {
  const location = useLocation();
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [cancelling, setCancelling] = useState(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [successMsg, setSuccessMsg] = useState(
    location.state?.bookingSuccess ? "Booking confirmed successfully." : ""
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      setError("");
      try {
        const result = await bookingsApi.myBookings();
        if (!cancelled) setBookings(result || []);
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
  }, [reloadKey]);

  const canCancel = (booking) =>
    booking.status === "CONFIRMED" && !isEventStarted({ dateTime: booking.event.dateTime });

  const handleCancel = async () => {
    if (!cancelling) return;
    setCancelBusy(true);
    setCancelError("");
    setSuccessMsg("");
    try {
      await bookingsApi.cancel(cancelling.id);
      setSuccessMsg("Booking cancelled successfully.");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setCancelError(extractErrorMessage(err, "Could not cancel this booking."));
    } finally {
      setCancelBusy(false);
      setCancelling(null);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <h1 className="mb-8 font-display text-4xl font-bold text-ink">My bookings</h1>
        <LoadingSkeleton lines={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <h1 className="mb-8 font-display text-4xl font-bold text-ink">My bookings</h1>
        <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      </div>
    );
  }

  if (bookings.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <h1 className="mb-8 font-display text-4xl font-bold text-ink">My bookings</h1>
        <EmptyState
          title="No bookings yet"
          description="You haven't booked any tickets. Explore upcoming events to get started."
        />
        <div className="text-center">
          <Link
            to="/events"
            className="inline-flex items-center gap-2 rounded-full bg-accent-500 px-6 py-3 font-semibold text-base-950 hover:bg-accent-400"
          >
            Browse events <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="mb-8 font-display text-4xl font-bold text-ink">My bookings</h1>
      {successMsg && (
        <div
          role="status"
          className="mb-6 rounded-lg border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-300"
        >
          {successMsg}
        </div>
      )}

      <div className="space-y-5">
        {bookings.map((booking) => (
          <article
            key={booking.id}
            className="rounded-2xl border border-base-800 bg-base-900 p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="font-display text-xl font-semibold text-ink">
                    {booking.event.name}
                  </h2>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      booking.status === "CONFIRMED"
                        ? "bg-green-500/15 text-green-400"
                        : "bg-base-800 text-ink-dim"
                    }`}
                  >
                    {booking.status}
                  </span>
                </div>
                <p className="mt-2 flex items-center gap-2 text-sm text-ink-dim">
                  <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
                  {formatEventDateTime(booking.event.dateTime, booking.event.timezone)}
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm text-ink-dim">
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden />
                  {booking.event.venue}
                </p>
              </div>
              <div className="text-right">
                <p className="font-display text-xl font-bold text-accent-500">
                  {formatPrice(booking.totalPrice)}
                </p>
                <p className="mt-1 flex items-center justify-end gap-1 text-sm text-ink-dim">
                  <Ticket className="h-4 w-4" aria-hidden />
                  {booking.tickets} × {formatPrice(booking.unitPriceAtBooking)}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-base-800 pt-4">
              <p className="text-xs text-ink-dim">
                Booking ID: <span className="font-mono text-ink-dim">{booking.id}</span>
              </p>
              {canCancel(booking) && (
                <button
                  onClick={() => {
                    setCancelling(booking);
                    setCancelError("");
                  }}
                  className="rounded-full border border-red-500/40 px-5 py-2 text-sm font-medium text-red-400 hover:bg-red-500/10"
                >
                  Cancel booking
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      <ConfirmDialog
        open={!!cancelling}
        title="Cancel this booking?"
        message={
          cancelling
            ? `Your ${cancelling.tickets} ticket${cancelling.tickets > 1 ? "s" : ""} for ${cancelling.event.name} will be released back to the pool. This cannot be undone.`
            : ""
        }
        confirmLabel="Yes, cancel it"
        destructive
        busy={cancelBusy}
        onConfirm={handleCancel}
        onCancel={() => setCancelling(null)}
      >
        {cancelError && <p role="alert">{cancelError}</p>}
      </ConfirmDialog>

      {cancelError && !cancelling && (
        <div role="alert" className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {cancelError}
        </div>
      )}
    </div>
  );
}
