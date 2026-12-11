import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Filter } from "lucide-react";
import { eventsApi } from "../lib/api";
import { extractErrorMessage } from "../lib/errors";
import EventCard from "../components/events/EventCard";
import { EmptyState, ErrorState, LoadingSkeleton } from "../components/StateViews";

const INITIAL_FILTERS = {
  name: "",
  venue: "",
  category: "",
  dateFrom: "",
  dateTo: "",
  minPrice: "",
  maxPrice: "",
};

function buildQueryParams(filters, page) {
  const params = { page, limit: 12 };
  Object.entries(filters).forEach(([key, value]) => {
    if (value && value.toString().trim() !== "") {
      params[key] = value.toString().trim();
    }
  });
  return params;
}

export default function EventsPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      setError("");
      try {
        const hasFilters = Object.values(appliedFilters).some((v) => v && v.toString().trim() !== "");
        const result = hasFilters
          ? await eventsApi.search(buildQueryParams(appliedFilters, page))
          : await eventsApi.list(buildQueryParams(appliedFilters, page));
        if (cancelled) return;
        setEvents(result.events || []);
        setPagination(result.pagination || null);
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
  }, [appliedFilters, page, reloadKey]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((f) => ({ ...f, [name]: value }));
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setAppliedFilters(filters);
  };

  const resetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
    setPage(1);
  };

  const totalPages = pagination?.totalPages || 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">
            Upcoming <span className="text-accent-500">events</span>
          </h1>
          <p className="mt-2 text-ink-dim">Find your next night out.</p>
        </div>
      </div>

      <form onSubmit={handleSearch} className="mb-8 rounded-2xl border border-base-800 bg-base-900 p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="f-name" className="mb-1.5 block text-sm font-medium text-ink">Search by name</label>
            <input id="f-name" name="name" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink placeholder-base-700 focus:border-accent-500 focus:outline-none" placeholder="Event name" value={filters.name} onChange={handleFilterChange} />
          </div>
          <div>
            <label htmlFor="f-venue" className="mb-1.5 block text-sm font-medium text-ink">Venue</label>
            <input id="f-venue" name="venue" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink placeholder-base-700 focus:border-accent-500 focus:outline-none" placeholder="Venue" value={filters.venue} onChange={handleFilterChange} />
          </div>
          <div>
            <label htmlFor="f-category" className="mb-1.5 block text-sm font-medium text-ink">Category</label>
            <input id="f-category" name="category" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink placeholder-base-700 focus:border-accent-500 focus:outline-none" placeholder="e.g. Music" value={filters.category} onChange={handleFilterChange} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="f-date-from" className="mb-1.5 block text-sm font-medium text-ink">From</label>
              <input id="f-date-from" name="dateFrom" type="date" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink focus:border-accent-500 focus:outline-none" value={filters.dateFrom} onChange={handleFilterChange} />
            </div>
            <div>
              <label htmlFor="f-date-to" className="mb-1.5 block text-sm font-medium text-ink">To</label>
              <input id="f-date-to" name="dateTo" type="date" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink focus:border-accent-500 focus:outline-none" value={filters.dateTo} onChange={handleFilterChange} />
            </div>
          </div>
          <div>
            <label htmlFor="f-min-price" className="mb-1.5 block text-sm font-medium text-ink">Min price</label>
            <input id="f-min-price" name="minPrice" type="number" min="0" step="0.01" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink placeholder-base-700 focus:border-accent-500 focus:outline-none" placeholder="0" value={filters.minPrice} onChange={handleFilterChange} />
          </div>
          <div>
            <label htmlFor="f-max-price" className="mb-1.5 block text-sm font-medium text-ink">Max price</label>
            <input id="f-max-price" name="maxPrice" type="number" min="0" step="0.01" className="w-full rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-ink placeholder-base-700 focus:border-accent-500 focus:outline-none" placeholder="Any" value={filters.maxPrice} onChange={handleFilterChange} />
          </div>
          <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-2">
            <button type="submit" className="inline-flex items-center gap-2 rounded-full bg-accent-500 px-6 py-2.5 text-sm font-semibold text-base-950 hover:bg-accent-400">
              <Search className="h-4 w-4" aria-hidden />
              Search
            </button>
            <button type="button" onClick={resetFilters} className="inline-flex items-center gap-2 rounded-full border border-base-700 px-6 py-2.5 text-sm font-medium text-ink-dim hover:text-ink">
              <Filter className="h-4 w-4" aria-hidden />
              Reset
            </button>
          </div>
        </div>
      </form>

      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-base-800 bg-base-900 p-5">
              <div className="skeleton mb-4 h-40 w-full rounded-xl" />
              <LoadingSkeleton lines={3} />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : events.length === 0 ? (
        <EmptyState
          title="No upcoming events"
          description="Try adjusting your search filters or check back soon for new events."
        />
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <Link key={event.id} to={`/events/${event.id}`} className="block">
                <EventCard event={event} />
              </Link>
            ))}
          </div>

          {totalPages > 1 && (
            <nav className="mt-10 flex items-center justify-center gap-4" aria-label="Pagination">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="rounded-full border border-base-700 px-5 py-2 text-sm text-ink-dim hover:text-ink disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm text-ink-dim">
                Page {pagination?.page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="rounded-full border border-base-700 px-5 py-2 text-sm text-ink-dim hover:text-ink disabled:opacity-40"
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
