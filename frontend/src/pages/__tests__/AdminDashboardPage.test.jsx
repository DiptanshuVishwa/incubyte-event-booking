import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import AdminDashboardPage from "../AdminDashboardPage";
import { eventsApi } from "../../lib/api";

vi.mock("../../lib/api", () => ({
  eventsApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    addSeats: vi.fn(),
  },
  bookingsApi: {},
  authApi: {},
}));

const mkEvent = (overrides = {}) => ({
  id: "evt-1",
  eventCode: "GIG1",
  name: "Midnight Bass",
  category: "Music",
  venue: "Blue Frog",
  dateTime: "2099-06-15T18:30:00.000+05:30",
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
    <MemoryRouter initialEntries={["/admin"]}>
      <Routes>
        <Route path="/admin" element={<AdminDashboardPage />} />
      </Routes>
    </MemoryRouter>
  );
}

const fill = async (label, value) => {
  await userEvent.clear(screen.getByLabelText(new RegExp(label, "i")));
  await userEvent.type(screen.getByLabelText(new RegExp(label, "i")), value);
};

describe("AdminDashboardPage", () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it("lists events with capacity and available seats for admins", async () => {
    eventsApi.list.mockResolvedValue({
      events: [mkEvent()],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });

    renderPage();
    expect(await screen.findByText("Midnight Bass")).toBeInTheDocument();
    expect(screen.getByText(/42 \/ 100/i)).toBeInTheDocument();
  });

  it("paginates through the existing backend event list", async () => {
    eventsApi.list
      .mockResolvedValueOnce({
        events: [mkEvent({ id: "evt-1", name: "Page One Event" })],
        pagination: { page: 1, limit: 12, total: 13, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        events: [mkEvent({ id: "evt-2", name: "Page Two Event" })],
        pagination: { page: 2, limit: 12, total: 13, totalPages: 2 },
      });
    renderPage();
    await screen.findByText("Page One Event");

    await userEvent.click(screen.getByRole("button", { name: /next/i }));

    expect(await screen.findByText("Page Two Event")).toBeInTheDocument();
    expect(eventsApi.list).toHaveBeenNthCalledWith(2, { page: 2, limit: 12 });
  });

  it("shows empty state when no events exist", async () => {
    eventsApi.list.mockResolvedValue({ events: [], pagination: { page: 1, limit: 12, total: 0, totalPages: 0 } });
    renderPage();
    expect(await screen.findByText(/no events yet/i)).toBeInTheDocument();
  });

  it("creates a new event and refreshes the list", async () => {
    eventsApi.list.mockResolvedValue({
      events: [],
      pagination: { page: 1, limit: 12, total: 0, totalPages: 0 },
    });

    eventsApi.create.mockResolvedValue(mkEvent());
    renderPage();
    await screen.findByText(/no events yet/i);

    await userEvent.click(screen.getByRole("button", { name: /new event/i }));
    await fill("event code", "FEST25");
    await fill(/^name/, "Summer Fest");
    await fill("venue", "Gateway Grounds");
    await fill("category", "Festival");
    await fill("date", "2099-12-31T19:00");
    await fill("price", "899");
    await fill("capacity", "500");

    await userEvent.click(screen.getByRole("button", { name: /create event/i }));

    await waitFor(() => expect(eventsApi.create).toHaveBeenCalled());
    expect(eventsApi.create.mock.calls[0][0]).toMatchObject({
      eventCode: "FEST25",
      name: "Summer Fest",
      venue: "Gateway Grounds",
      category: "Festival",
      ticketPrice: 899,
      totalCapacity: 500,
    });
  });

  it("rejects an empty ticket price instead of silently using zero", async () => {
    eventsApi.list.mockResolvedValue({
      events: [],
      pagination: { page: 1, limit: 12, total: 0, totalPages: 0 },
    });
    renderPage();
    await screen.findByText(/no events yet/i);

    await userEvent.click(screen.getByRole("button", { name: /new event/i }));
    await fill("event code", "FEST25");
    await fill(/^name/, "Summer Fest");
    await fill("venue", "Gateway Grounds");
    await fill("category", "Festival");
    await fill("date", "2099-12-31T19:00");
    await fill("capacity", "500");
    await userEvent.click(screen.getByRole("button", { name: /create event/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/ticket price/i);
    expect(eventsApi.create).not.toHaveBeenCalled();
  });

  it("shows backend validation errors when creating fails", async () => {
    eventsApi.list.mockResolvedValue({ events: [], pagination: { page: 1, limit: 12, total: 0, totalPages: 0 } });
    eventsApi.create.mockRejectedValue({
      response: { data: { error: { code: "VALIDATION_ERROR", message: "Validation failed", details: [{ path: "ticketPrice", message: "ticketPrice must be a non-negative decimal" }] } } },
    });
    renderPage();
    await screen.findByText(/no events yet/i);

    await userEvent.click(screen.getByRole("button", { name: /new event/i }));
    await fill("event code", "FEST25");
    await fill(/^name/, "Summer Fest");
    await fill("venue", "Gateway Grounds");
    await fill("category", "Festival");
    await fill("date", "2099-12-31T19:00");
    await fill("price", "899");
    await fill("capacity", "500");
    await userEvent.click(screen.getByRole("button", { name: /create event/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/non-negative decimal/i);
  });

  it("adds seats to an existing event and refreshes", async () => {
    eventsApi.list.mockResolvedValue({
      events: [mkEvent()],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });
    eventsApi.addSeats.mockResolvedValue(mkEvent({ totalCapacity: 150, seatsAvailable: 92 }));
    renderPage();
    await screen.findByText("Midnight Bass");

    await userEvent.click(
      screen.getAllByRole("button", { name: /add seats/i })[0]
    );
    fireEvent.change(screen.getByLabelText(/^seats/i), {
      target: { value: "50" },
    });
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: /add seats/i,
      })
    );

    await waitFor(() => expect(eventsApi.addSeats).toHaveBeenCalledWith("evt-1", 50));
    await waitFor(() => expect(eventsApi.list).toHaveBeenCalledTimes(2));
  });

  it("deletes an event after confirmation", async () => {
    eventsApi.list.mockResolvedValue({
      events: [mkEvent()],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });
    eventsApi.delete.mockResolvedValue({ id: "evt-1", message: "Event deleted successfully" });
    renderPage();
    await screen.findByText("Midnight Bass");

    await userEvent.click(screen.getByRole("button", { name: /delete/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /yes, delete/i }));
    await waitFor(() => expect(eventsApi.delete).toHaveBeenCalledWith("evt-1"));
  });

  it("shows conflict when deleting an event with bookings", async () => {
    eventsApi.list.mockResolvedValue({
      events: [mkEvent()],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });
    eventsApi.delete.mockRejectedValue({
      response: { data: { error: { code: "CONFLICT", message: "Cannot delete an event that has existing booking records" } } },
    });
    renderPage();
    await screen.findByText("Midnight Bass");

    await userEvent.click(screen.getByRole("button", { name: /delete/i }));
    await userEvent.click(screen.getByRole("button", { name: /yes, delete/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/cannot delete/i);
  });

  it("edits an event's fields", async () => {
    eventsApi.list.mockResolvedValue({
      events: [mkEvent()],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });

    eventsApi.update.mockResolvedValue(mkEvent({ name: "Renamed Event" }));
    renderPage();
    await screen.findByText("Midnight Bass");

    await userEvent.click(screen.getByRole("button", { name: /edit/i }));
    await fill(/^name/, "Renamed Event");
    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() =>
      expect(eventsApi.update).toHaveBeenCalledWith(
        "evt-1",
        expect.objectContaining({ name: "Renamed Event" })
      )
    );
  });

  it("submits an edit instant in the selected IANA timezone", async () => {
    vi.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(0);
    eventsApi.list.mockResolvedValue({
      events: [
        mkEvent({
          dateTime: "2099-06-15T13:00:00.000Z",
          timezone: "Asia/Kolkata",
        }),
      ],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });
    eventsApi.update.mockResolvedValue(mkEvent());
    renderPage();
    await screen.findByText("Midnight Bass");

    await userEvent.click(screen.getByRole("button", { name: /edit/i }));
    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(eventsApi.update).toHaveBeenCalled());
    expect(eventsApi.update.mock.calls[0][1].dateTime).toBe(
      "2099-06-15T18:30:00+05:30"
    );
  });
});
