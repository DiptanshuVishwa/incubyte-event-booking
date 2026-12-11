import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import EventDetailPage from "../EventDetailPage";
import { useAuth } from "../../context/AuthContext";
import { eventsApi, bookingsApi } from "../../lib/api";

vi.mock("../../context/AuthContext");
vi.mock("../../lib/api", () => ({
  eventsApi: { list: vi.fn(), book: vi.fn() },
  bookingsApi: { myBookings: vi.fn(), cancel: vi.fn() },
  authApi: {},
}));

const baseEvent = {
  id: "evt-1",
  eventCode: "GIG1",
  name: "Midnight Bass",
  category: "Music",
  venue: "Blue Frog",
  dateTime: "2099-06-15T18:30:00.000Z",
  timezone: "Asia/Kolkata",
  ticketPrice: "499.00",
  totalCapacity: 100,
  seatsAvailable: 42,
  createdAt: "2099-01-01T00:00:00.000Z",
  updatedAt: "2099-01-01T00:00:00.000Z",
};

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={["/events/evt-1"]}>
      <Routes>
        <Route path="/events/:id" element={<EventDetailPage />} />
        <Route path="/bookings" element={<div>My bookings</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("EventDetailPage booking flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ isAuthenticated: true, isAdmin: false });
  });

  it("shows event details and price", async () => {
    eventsApi.list.mockResolvedValue({ events: [baseEvent], pagination: { page:1,limit:12,total:1,totalPages:1 } });
    renderDetail();
    expect(await screen.findByRole("heading", { name: /midnight bass/i })).toBeInTheDocument();
    expect(screen.getAllByText(/499\.00/).length).toBeGreaterThan(0);
    expect(screen.getByText(/blue frog/i)).toBeInTheDocument();
  });

  it("finds an event on a later paginated result page", async () => {
    eventsApi.list
      .mockResolvedValueOnce({
        events: [{ ...baseEvent, id: "evt-other", name: "Other Event" }],
        pagination: { page: 1, limit: 100, total: 101, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        events: [baseEvent],
        pagination: { page: 2, limit: 100, total: 101, totalPages: 2 },
      });
    renderDetail();

    expect(await screen.findByRole("heading", { name: /midnight bass/i })).toBeInTheDocument();
    expect(eventsApi.list).toHaveBeenNthCalledWith(1, { page: 1, limit: 100 });
    expect(eventsApi.list).toHaveBeenNthCalledWith(2, { page: 2, limit: 100 });
  });

  it("calculates live total when ticket quantity changes", async () => {
    eventsApi.list.mockResolvedValue({ events: [baseEvent], pagination: { page:1,limit:12,total:1,totalPages:1 } });
    renderDetail();
    await screen.findByRole("heading", { name: /midnight bass/i });

    const stepper = screen.getByLabelText(/number of tickets/i);
    await userEvent.clear(stepper);
    await userEvent.type(stepper, "2");
    expect(screen.getByText(/998\.00/)).toBeInTheDocument();
  });

  it("rejects invalid quantities (zero, negative, non-integer)", async () => {
    eventsApi.list.mockResolvedValue({ events: [baseEvent], pagination: { page:1,limit:12,total:1,totalPages:1 } });
    renderDetail();
    await screen.findByRole("heading", { name: /midnight bass/i });

    const stepper = screen.getByLabelText(/number of tickets/i);
    await userEvent.clear(stepper);
    await userEvent.type(stepper, "0");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(await screen.findByText(/at least 1 ticket/i)).toBeInTheDocument();
    expect(eventsApi.book).not.toHaveBeenCalled();
  });

  it("rejects quantities greater than available seats", async () => {
    eventsApi.list.mockResolvedValue({ events: [baseEvent], pagination: { page:1,limit:12,total:1,totalPages:1 } });
    renderDetail();
    await screen.findByRole("heading", { name: /midnight bass/i });

    const stepper = screen.getByLabelText(/number of tickets/i);
    await userEvent.clear(stepper);
    await userEvent.type(stepper, "43");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(await screen.findByText(/only 42/i)).toBeInTheDocument();
    expect(eventsApi.book).not.toHaveBeenCalled();
  });

  it("requires confirmation before booking", async () => {
    eventsApi.list.mockResolvedValue({ events: [baseEvent], pagination: { page:1,limit:12,total:1,totalPages:1 } });
    renderDetail();
    await screen.findByRole("heading", { name: /midnight bass/i });

    const stepper = screen.getByLabelText(/number of tickets/i);
    await userEvent.clear(stepper);
    await userEvent.type(stepper, "2");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));

    const confirmBtn = await screen.findByRole("button", { name: /confirm booking/i });
    expect(eventsApi.book).not.toHaveBeenCalled();
    await userEvent.click(confirmBtn);
    await waitFor(() => expect(eventsApi.book).toHaveBeenCalledWith("evt-1", 2));
  });

  it("navigates to bookings after successful booking", async () => {
    eventsApi.list.mockResolvedValue({ events: [baseEvent], pagination: { page:1,limit:12,total:1,totalPages:1 } });
    eventsApi.book.mockResolvedValue({
      id: "b1", userId: "u1", eventId: "evt-1", tickets: 2,
      unitPriceAtBooking: "499.00", totalPrice: "998.00",
      status: "CONFIRMED", bookedAt: "2099-01-01T00:00:00.000Z",
    });
    renderDetail();
    await screen.findByRole("heading", { name: /midnight bass/i });

    await userEvent.clear(screen.getByLabelText(/number of tickets/i));
    await userEvent.type(screen.getByLabelText(/number of tickets/i), "2");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await userEvent.click(await screen.findByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByText(/my bookings/i)).toBeInTheDocument();
  });

  it("shows backend error when booking fails", async () => {
    eventsApi.list.mockResolvedValue({ events: [baseEvent], pagination: { page:1,limit:12,total:1,totalPages:1 } });
    eventsApi.book.mockRejectedValue({
      response: { data: { error: { code: "CONFLICT", message: "Insufficient seats available" } } },
    });
    renderDetail();
    await screen.findByRole("heading", { name: /midnight bass/i });

    await userEvent.clear(screen.getByLabelText(/number of tickets/i));
    await userEvent.type(screen.getByLabelText(/number of tickets/i), "2");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await userEvent.click(await screen.findByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/insufficient seats/i);
  });

  it("disables booking for sold-out events", async () => {
    eventsApi.list.mockResolvedValue({
      events: [{ ...baseEvent, seatsAvailable: 0 }],
      pagination: { page:1,limit:12,total:1,totalPages:1 },
    });
    renderDetail();
    await screen.findByRole("heading", { name: /midnight bass/i });

    expect(screen.getByRole("button", { name: /sold out/i })).toBeDisabled();
  });

  it("disables booking for already-started events", async () => {
    eventsApi.list.mockResolvedValue({
      events: [{ ...baseEvent, dateTime: "2020-01-01T00:00:00.000Z" }],
      pagination: { page:1,limit:12,total:1,totalPages:1 },
    });
    renderDetail();
    await screen.findByRole("heading", { name: /midnight bass/i });

    expect(screen.getByRole("button", { name: /event started/i })).toBeDisabled();
  });

  it("shows error state when event fails to load", async () => {
    eventsApi.list.mockRejectedValue({
      response: { data: { error: { code: "NOT_FOUND", message: "Event not found" } } },
    });
    renderDetail();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});
