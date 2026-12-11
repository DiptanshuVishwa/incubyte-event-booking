import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Users } from "lucide-react";
import { eventsApi } from "../lib/api";
import { extractErrorMessage } from "../lib/errors";
import {
  formatPrice,
  formatEventDateTime,
  formatDateTimeInZone,
  zonedDateTimeToIso,
  isEventStarted,
} from "../lib/format";
import ConfirmDialog from "../components/ConfirmDialog";
import EventImage from "../components/events/EventImage";
import { EmptyState, ErrorState, LoadingSkeleton } from "../components/StateViews";

const EMPTY_FORM = {
  eventCode: "",
  name: "",
  venue: "",
  category: "",
  dateTime: "",
  timezone: "Asia/Kolkata",
  ticketPrice: "",
  totalCapacity: "",
};

function toLocalInputValue(isoString, timezone) {
  return formatDateTimeInZone(isoString, timezone);
}

export default function AdminDashboardPage() {
  const [events, setEvents] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [formBusy, setFormBusy] = useState(false);

  const [seatsEvent, setSeatsEvent] = useState(null);
  const [seatsValue, setSeatsValue] = useState("");
  const [seatsError, setSeatsError] = useState("");
  const [seatsBusy, setSeatsBusy] = useState(false);

  const [deleteEvent, setDeleteEvent] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      setError("");
      try {
        const result = await eventsApi.list({ page, limit: 12 });
        if (!cancelled) {
          setEvents(result.events || []);
          setPagination(result.pagination || null);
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
  }, [page, reloadKey]);

  const openCreate = () => {
    setEditingEvent(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (event) => {
    setEditingEvent(event);
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: toLocalInputValue(
        event.dateTime,
        event.timezone || "Asia/Kolkata"
      ),
      timezone: event.timezone || "Asia/Kolkata",
      ticketPrice: event.ticketPrice,
      totalCapacity: String(event.totalCapacity),
    });
    setFormError("");
    setFormOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setActionError("");

    if (!form.eventCode.trim() || !form.name.trim() || !form.venue.trim() || !form.category.trim() || !form.dateTime) {
      setFormError("Please fill in all required fields.");
      return;
    }
    const price = Number(form.ticketPrice);
    const capacity = Number(form.totalCapacity);
    if (form.ticketPrice.trim() === "") {
      setFormError("Ticket price is required.");
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setFormError("Ticket price must be a non-negative number.");
      return;
    }
    if (!Number.isInteger(capacity) || capacity < 1) {
      setFormError("Total capacity must be a positive whole number.");
      return;
    }

    const isoWithOffset = zonedDateTimeToIso(form.dateTime, form.timezone);
    if (!isoWithOffset) {
      setFormError("Please enter a valid date and IANA timezone.");
      return;
    }

    const payload = {
      eventCode: form.eventCode.trim().toUpperCase(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category.trim(),
      dateTime: isoWithOffset,
      timezone: form.timezone,
      ticketPrice: price,
      totalCapacity: capacity,
    };

    setFormBusy(true);
    try {
      if (editingEvent) {
        await eventsApi.update(editingEvent.id, payload);
        setSuccessMsg(`Event "${payload.name}" updated.`);
      } else {
        await eventsApi.create(payload);
        setSuccessMsg(`Event "${payload.name}" created.`);
      }
      setFormOpen(false);
      setPage(1);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setFormError(extractErrorMessage(err, "Could not save the event."));
    } finally {
      setFormBusy(false);
    }
  };

  const handleAddSeats = async () => {
    if (!seatsEvent) return;
    setSeatsError("");
    const seats = Number(seatsValue);
    if (!Number.isInteger(seats) || seats < 1) {
      setSeatsError("Seats must be a positive whole number.");
      return;
    }
    setSeatsBusy(true);
    setActionError("");
    try {
      await eventsApi.addSeats(seatsEvent.id, seats);
      setSuccessMsg(`Added ${seats} seats to "${seatsEvent.name}".`);
      setSeatsEvent(null);
      setSeatsValue("");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setSeatsError(extractErrorMessage(err, "Could not add seats."));
    } finally {
      setSeatsBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteEvent) return;
    setDeleteBusy(true);
    setActionError("");
    try {
      await eventsApi.delete(deleteEvent.id);
      setSuccessMsg(`Event "${deleteEvent.name}" deleted.`);
      setDeleteEvent(null);
      setPage(1);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setDeleteEvent(null);
      setActionError(extractErrorMessage(err, "Could not delete the event."));
    } finally {
      setDeleteBusy(false);
    }
  };

  const totalPages = pagination?.totalPages || 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl font-bold text-ink">
          Admin <span className="text-accent-500">dashboard</span>
        </h1>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-full bg-accent-500 px-6 py-2.5 font-semibold text-base-950 hover:bg-accent-400"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New event
        </button>
      </div>

      {successMsg && (
        <div role="status" className="mb-6 rounded-lg border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-300">
          {successMsg}
        </div>
      )}
      {actionError && (
        <div role="alert" className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {actionError}
        </div>
      )}

      {isLoading ? (
        <LoadingSkeleton lines={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : events.length === 0 ? (
        <EmptyState title="No events yet" description="Create your first event to get started." />
      ) : (
        <>
          <div className="space-y-4">
            {events.map((event) => (
              <article
                key={event.id}
                className="flex flex-wrap items-center gap-5 rounded-2xl border border-base-800 bg-base-900 p-4 sm:flex-nowrap"
              >
              <div className="h-20 w-32 shrink-0 overflow-hidden rounded-xl">
                <EventImage event={event} className="h-full w-full object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-lg font-semibold text-ink">{event.name}</h2>
                <p className="mt-1 text-sm text-ink-dim">
                  {formatEventDateTime(event.dateTime, event.timezone)}
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm text-ink-dim">
                  <Users className="h-4 w-4 shrink-0" aria-hidden />
                  Seats available: {event.seatsAvailable} / {event.totalCapacity}
                </p>
                <p className="mt-1 text-sm font-medium text-accent-500">
                  {formatPrice(event.ticketPrice)}
                  {isEventStarted(event) && (
                    <span className="ml-3 rounded-full bg-base-800 px-2 py-0.5 text-xs text-ink-dim">Started</span>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  onClick={() => openEdit(event)}
                  aria-label={`Edit ${event.name}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-base-700 px-4 py-2 text-sm text-ink-dim hover:border-accent-500 hover:text-accent-500"
                >
                  <Pencil className="h-4 w-4" aria-hidden />
                  Edit
                </button>
                <button
                  onClick={() => {
                    setSeatsEvent(event);
                    setSeatsValue("");
                    setSeatsError("");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-base-700 px-4 py-2 text-sm text-ink-dim hover:border-accent-500 hover:text-accent-500"
                >
                  Add seats
                </button>
                <button
                  onClick={() => setDeleteEvent(event)}
                  aria-label={`Delete ${event.name}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 px-4 py-2 text-sm text-red-400 hover:bg-red-500/10"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                  Delete
                </button>
              </div>
              </article>
            ))}
          </div>
          {totalPages > 1 && (
            <nav
              className="mt-8 flex items-center justify-center gap-4"
              aria-label="Pagination"
            >
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1}
                className="rounded-full border border-base-700 px-5 py-2 text-sm text-ink-dim hover:text-ink disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm text-ink-dim">
                Page {pagination?.page || page} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
                disabled={page >= totalPages}
                className="rounded-full border border-base-700 px-5 py-2 text-sm text-ink-dim hover:text-ink disabled:opacity-40"
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}

      {/* Create/Edit form dialog */}
      {formOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/70 p-4" role="dialog" aria-modal="true" aria-label={editingEvent ? "Edit event" : "Create event"}>
          <div className="w-full max-w-lg rounded-2xl border border-base-700 bg-base-900 p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-ink">
              {editingEvent ? "Edit event" : "Create event"}
            </h2>
            {formError && (
              <div role="alert" className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {formError}
              </div>
            )}
            <form onSubmit={handleFormSubmit} noValidate className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ev-code" className="mb-1.5 block text-sm font-medium text-ink">Event code</label>
                <input id="ev-code" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink focus:border-accent-500 focus:outline-none" value={form.eventCode}
                  onChange={(e) => setForm((f) => ({ ...f, eventCode: e.target.value }))} />
              </div>
              <div>
                <label htmlFor="ev-name" className="mb-1.5 block text-sm font-medium text-ink">Name</label>
                <input id="ev-name" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink focus:border-accent-500 focus:outline-none" value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              </div>
              <div>
                <label htmlFor="ev-venue" className="mb-1.5 block text-sm font-medium text-ink">Venue</label>
                <input id="ev-venue" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink focus:border-accent-500 focus:outline-none" value={form.venue}
                  onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))} />
              </div>
              <div>
                <label htmlFor="ev-category" className="mb-1.5 block text-sm font-medium text-ink">Category</label>
                <input id="ev-category" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink focus:border-accent-500 focus:outline-none" value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} />
              </div>
              <div>
                <label htmlFor="ev-date" className="mb-1.5 block text-sm font-medium text-ink">Date and time</label>
                <input id="ev-date" type="datetime-local" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink focus:border-accent-500 focus:outline-none" value={form.dateTime}
                  onChange={(e) => setForm((f) => ({ ...f, dateTime: e.target.value }))} />
              </div>
              <div>
                <label htmlFor="ev-price" className="mb-1.5 block text-sm font-medium text-ink">Ticket price</label>
                <input id="ev-price" type="number" min="0" step="0.01" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink focus:border-accent-500 focus:outline-none" value={form.ticketPrice}
                  onChange={(e) => setForm((f) => ({ ...f, ticketPrice: e.target.value }))} />
              </div>
              <div>
                <label htmlFor="ev-capacity" className="mb-1.5 block text-sm font-medium text-ink">Total capacity</label>
                <input id="ev-capacity" type="number" min="1" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink focus:border-accent-500 focus:outline-none" value={form.totalCapacity}
                  onChange={(e) => setForm((f) => ({ ...f, totalCapacity: e.target.value }))} />
              </div>
              <div>
                <label htmlFor="ev-tz" className="mb-1.5 block text-sm font-medium text-ink">Timezone</label>
                <input id="ev-tz" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink focus:border-accent-500 focus:outline-none" value={form.timezone}
                  onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))} />
              </div>
              <div className="flex justify-end gap-3 sm:col-span-2">
                <button type="button" onClick={() => setFormOpen(false)} className="rounded-full border border-base-700 px-5 py-2 text-sm text-ink-dim hover:text-ink" disabled={formBusy}>
                  Cancel
                </button>
                <button type="submit" className="rounded-full bg-accent-500 px-6 py-2 text-sm font-semibold text-base-950 hover:bg-accent-400 disabled:opacity-50" disabled={formBusy}>
                  {formBusy ? "Saving…" : editingEvent ? "Save changes" : "Create event"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add seats dialog */}
      <ConfirmDialog
        open={!!seatsEvent}
        title={`Add seats — ${seatsEvent?.name || ""}`}
        message="Enter the number of seats to add to total capacity."
        confirmLabel="Add seats"
        busy={seatsBusy}
        onConfirm={handleAddSeats}
        onCancel={() => setSeatsEvent(null)}
      >
        <div className="mt-4">
          <label htmlFor="seats-input" className="mb-1.5 block text-sm font-medium text-ink">Seats</label>
          <input
            id="seats-input"
            type="number"
            min="1"
            value={seatsValue}
            onChange={(e) => setSeatsValue(e.target.value)}
            className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink focus:border-accent-500 focus:outline-none"
          />
          {seatsError && <p className="mt-1 text-sm text-red-400">{seatsError}</p>}
        </div>
      </ConfirmDialog>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!deleteEvent}
        title={`Delete "${deleteEvent?.name || ""}"?`}
        message="This action cannot be undone. Events with existing bookings cannot be deleted."
        confirmLabel="Yes, delete"
        cancelLabel="Keep event"
        destructive
        busy={deleteBusy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteEvent(null)}
      />
    </div>
  );
}
