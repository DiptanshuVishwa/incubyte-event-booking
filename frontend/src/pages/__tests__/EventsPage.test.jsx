import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import EventsPage from "../EventsPage";
import { useAuth } from "../../context/AuthContext";
import { eventsApi } from "../../lib/api";

vi.mock("../../context/AuthContext");
vi.mock("../../lib/api", () => ({
  eventsApi: { list: vi.fn(), search: vi.fn() },
  bookingsApi: {},
  authApi: {},
}));

const paged = (events, page = 1, total = events.length) => ({
  events,
  pagination: { page, limit: 20, total, totalPages: Math.max(1, Math.ceil(total / 20)) },
});

const mkEvent = (id, name, overrides = {}) => ({
  id,
  eventCode: `EV${id}`,
  name,
  category: "Music",
  venue: "Blue Frog",
  dateTime: "2099-06-15T18:30:00.000Z",
  timezone: "Asia/Kolkata",
  ticketPrice: "499.00",
  totalCapacity: 100,
  seatsAvailable: 42,
  createdAt: "2099-01-01T00:00:00.000Z",
  updatedAt: "2099-01-01T00:00:00.000Z",
  ...overrides,
});

function renderPage() {
  return render(
    <MemoryRouter>
      <EventsPage />
    </MemoryRouter>
  );
}

describe("EventsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ isAuthenticated: true, isAdmin: false });
  });

  it("shows loading skeletons while fetching, then event cards", async () => {
    eventsApi.list.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getAllByRole("status").length).toBeGreaterThan(0);

    eventsApi.list.mockResolvedValue(paged([mkEvent("1", "Midnight Bass")]));
    renderPage();
    await waitFor(() => expect(screen.getByText("Midnight Bass")).toBeInTheDocument());
  });

  it("loads events from the authenticated list endpoint", async () => {
    eventsApi.list.mockResolvedValue(paged([mkEvent("1", "Gig One")]));
    renderPage();
    await waitFor(() => expect(eventsApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1 })
    ));
    expect(await screen.findByText("Gig One")).toBeInTheDocument();
  });

  it("shows empty state when no events exist", async () => {
    eventsApi.list.mockResolvedValue(paged([]));
    renderPage();
    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
  });

  it("shows error state with retry on API failure", async () => {
    eventsApi.list.mockRejectedValue({
      response: { data: { error: { code: "INTERNAL_SERVER_ERROR", message: "Server down" } } },
    });
    renderPage();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });

  it("submits search filters through the search endpoint", async () => {
    eventsApi.list.mockResolvedValue(paged([]));
    eventsApi.search.mockResolvedValue(paged([mkEvent("2", "Deep Purple Night")]));
    renderPage();
    await screen.findByText(/no upcoming events/i);

    await userEvent.type(screen.getByLabelText(/search by name/i), "purple");
    await userEvent.click(screen.getByRole("button", { name: /^search$/i }));

    await waitFor(() =>
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({ name: "purple" })
      )
    );
    expect(await screen.findByText("Deep Purple Night")).toBeInTheDocument();
  });

  it("paginates to the next page", async () => {
    eventsApi.list.mockResolvedValue(
      paged([mkEvent("1", "Page One Event")], 1, 40)
    );
    renderPage();
    await screen.findByText("Page One Event");

    const nextBtn = screen.getByRole("button", { name: /next/i });
    expect(nextBtn).toBeEnabled();
    eventsApi.list.mockResolvedValue(
      paged([mkEvent("2", "Page Two Event")], 2, 40)
    );
    await userEvent.click(nextBtn);

    await waitFor(() => expect(eventsApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2 })
    ));
    expect(await screen.findByText("Page Two Event")).toBeInTheDocument();
  });
});
