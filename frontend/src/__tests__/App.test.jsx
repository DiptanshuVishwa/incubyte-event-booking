import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../App";
import { AuthProvider } from "../context/AuthContext";
import { authApi, eventsApi, bookingsApi } from "../lib/api";

vi.mock("../lib/api", () => ({
  authApi: { register: vi.fn(), login: vi.fn(), me: vi.fn() },
  eventsApi: {
    list: vi.fn(),
    search: vi.fn(),
    book: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    addSeats: vi.fn(),
  },
  bookingsApi: { myBookings: vi.fn(), cancel: vi.fn() },
}));

const user = { id: "u1", name: "Asha", email: "asha@test.dev", role: "USER" };
const admin = { id: "a1", name: "Admin", email: "admin@test.dev", role: "ADMIN" };

const paged = (events) => ({
  events,
  pagination: { page: 1, limit: 12, total: events.length, totalPages: 1 },
});

const mkEvent = {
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

function renderApp(route) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("App routing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    eventsApi.list.mockResolvedValue(paged([mkEvent]));
    bookingsApi.myBookings.mockResolvedValue([]);
  });

  it("redirects guests at / to the login page", async () => {
    renderApp("/");
    expect(await screen.findByRole("heading", { name: /welcome back/i })).toBeInTheDocument();
  });

  it("renders login and registration routes for guests", async () => {
    const loginRender = renderApp("/login");
    expect(await screen.findByRole("heading", { name: /welcome back/i })).toBeInTheDocument();
    loginRender.unmount();

    renderApp("/register");
    expect(await screen.findByRole("heading", { name: /create your account/i })).toBeInTheDocument();
  });

  it("redirects guests at /events (protected) to login", async () => {
    renderApp("/events");
    expect(await screen.findByRole("heading", { name: /welcome back/i })).toBeInTheDocument();
    expect(eventsApi.list).not.toHaveBeenCalled();
  });

  it("redirects authenticated users at / to the events page", async () => {
    localStorage.setItem("afterhours.auth_token", "tok-user");
    authApi.me.mockResolvedValue(user);
    renderApp("/");
    expect(await screen.findByText(/find your next night out/i)).toBeInTheDocument();
  });

  it("renders the event detail route for an authenticated user", async () => {
    localStorage.setItem("afterhours.auth_token", "tok-user");
    authApi.me.mockResolvedValue(user);
    renderApp("/events/evt-1");
    expect(
      await screen.findByRole("heading", { name: /midnight bass/i })
    ).toBeInTheDocument();
  });

  it("renders the admin dashboard for an admin at /admin", async () => {
    localStorage.setItem("afterhours.auth_token", "tok-admin");
    authApi.me.mockResolvedValue(admin);
    renderApp("/admin");
    expect(
      await screen.findByRole("heading", { name: /admin dashboard/i })
    ).toBeInTheDocument();
  });

  it("redirects guests at /admin to login", async () => {
    renderApp("/admin");
    expect(await screen.findByRole("heading", { name: /welcome back/i })).toBeInTheDocument();
  });

  it("renders a 404 fallback for unknown routes", async () => {
    localStorage.setItem("afterhours.auth_token", "tok-user");
    authApi.me.mockResolvedValue(user);
    renderApp("/no-such-page");
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: /page not found/i })
      ).toBeInTheDocument()
    );
  });
});
