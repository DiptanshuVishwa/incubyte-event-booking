import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import MyBookingsPage from "../MyBookingsPage";
import { bookingsApi, eventsApi } from "../../lib/api";

vi.mock("../../lib/api", () => ({
  bookingsApi: { myBookings: vi.fn(), cancel: vi.fn() },
  eventsApi: { list: vi.fn() },
  authApi: {},
}));

const mkBooking = (overrides = {}) => ({
  id: "b1",
  userId: "u1",
  eventId: "evt-1",
  tickets: 2,
  unitPriceAtBooking: "499.00",
  totalPrice: "998.00",
  status: "CONFIRMED",
  bookedAt: "2099-01-01T00:00:00.000Z",
  event: {
    id: "evt-1",
    eventCode: "GIG1",
    name: "Midnight Bass",
    venue: "Blue Frog",
    category: "Music",
    dateTime: "2099-06-15T18:30:00.000Z",
    timezone: "Asia/Kolkata",
    ticketPrice: "499.00",
  },
  ...overrides,
});

function renderPage(initialEntries = ["/bookings"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/bookings" element={<MyBookingsPage />} />
        <Route path="/events" element={<div>Events page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("MyBookingsPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows loading skeleton then bookings with details", async () => {
    bookingsApi.myBookings.mockImplementation(() => new Promise(() => {}));
    renderPage();
    expect(screen.getByRole("status")).toBeInTheDocument();

    bookingsApi.myBookings.mockResolvedValue([mkBooking()]);
    const { unmount } = renderPage();
    expect(await screen.findByText("Midnight Bass")).toBeInTheDocument();
    expect(screen.getByText(/998\.00/)).toBeInTheDocument();
    expect(screen.getByText("CONFIRMED")).toBeInTheDocument();
    unmount();
  });

  it("shows empty state when no bookings", async () => {
    bookingsApi.myBookings.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /browse events/i })).toBeInTheDocument();
  });

  it("shows error state with retry on failure", async () => {
    bookingsApi.myBookings.mockRejectedValue({
      response: { data: { error: { code: "INTERNAL_SERVER_ERROR", message: "Server down" } } },
    });
    renderPage();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });

  it("shows Cancel button only for confirmed future bookings", async () => {
    bookingsApi.myBookings.mockResolvedValue([
      mkBooking({ id: "b1", status: "CONFIRMED" }),
      mkBooking({ id: "b2", status: "CANCELLED" }),
      mkBooking({ id: "b3", status: "CONFIRMED", event: { ...mkBooking().event, dateTime: "2020-01-01T00:00:00.000Z" } }),
    ]);
    renderPage();
    await screen.findAllByText("Midnight Bass");
    expect(screen.getAllByRole("button", { name: /cancel booking/i })).toHaveLength(1);
    expect(screen.getAllByText("CANCELLED").length).toBeGreaterThan(0);
  });

  it("requires confirmation dialog before cancelling", async () => {
    bookingsApi.myBookings.mockResolvedValue([mkBooking()]);
    renderPage();
    await screen.findByText("Midnight Bass");

    await userEvent.click(screen.getByRole("button", { name: /cancel booking/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(bookingsApi.cancel).not.toHaveBeenCalled();
  });

  it("cancels booking and refreshes list on success", async () => {
    bookingsApi.myBookings.mockResolvedValue([mkBooking()]);
    bookingsApi.cancel.mockResolvedValue({ ...mkBooking(), status: "CANCELLED" });
    renderPage();
    await screen.findByText("Midnight Bass");

    await userEvent.click(screen.getByRole("button", { name: /cancel booking/i }));
    await userEvent.click(screen.getByRole("button", { name: /yes, cancel it/i }));

    await waitFor(() =>
      expect(bookingsApi.cancel).toHaveBeenCalledWith("b1")
    );
    await waitFor(() =>
      expect(bookingsApi.myBookings).toHaveBeenCalledTimes(2)
    );
    expect(await screen.findByRole("status")).toHaveTextContent(/booking cancelled/i);
  });

  it("shows booking success feedback after redirecting from booking", async () => {
    bookingsApi.myBookings.mockResolvedValue([mkBooking()]);
    renderPage([
      {
        pathname: "/bookings",
        state: { bookingSuccess: true },
      },
    ]);

    expect(await screen.findByRole("status")).toHaveTextContent(/booking confirmed/i);
  });

  it("shows backend conflict error when cancellation fails", async () => {
    bookingsApi.myBookings.mockResolvedValue([mkBooking()]);
    bookingsApi.cancel.mockRejectedValue({
      response: { data: { error: { code: "CONFLICT", message: "Booking is already cancelled" } } },
    });
    renderPage();
    await screen.findByText("Midnight Bass");

    await userEvent.click(screen.getByRole("button", { name: /cancel booking/i }));
    await userEvent.click(screen.getByRole("button", { name: /yes, cancel it/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/already cancelled/i);
  });
});
