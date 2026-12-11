import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Navbar from "../Navbar";
import { useAuth } from "../../context/AuthContext";

vi.mock("../../context/AuthContext");

function renderNav(route = "/") {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <Navbar />
    </MemoryRouter>
  );
}

describe("Navbar", () => {
  it("shows brand, Events and My Bookings links for a logged-in user", () => {
    useAuth.mockReturnValue({
      isAuthenticated: true,
      isAdmin: false,
      user: { name: "Asha" },
      logout: vi.fn(),
    });
    renderNav();
    expect(screen.getByText("AFTER")).toBeInTheDocument();
    expect(screen.getByText("HOURS")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^events$/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /dashboard/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /logout/i })).toBeInTheDocument();
  });

  it("shows Dashboard link for admins", () => {
    useAuth.mockReturnValue({
      isAuthenticated: true,
      isAdmin: true,
      user: { name: "Admin" },
      logout: vi.fn(),
    });
    renderNav();
    expect(screen.getByRole("link", { name: /dashboard/i })).toBeInTheDocument();
  });

  it("shows Login/Register buttons for guests", () => {
    useAuth.mockReturnValue({
      isAuthenticated: false,
      isAdmin: false,
      user: null,
      logout: vi.fn(),
    });
    renderNav();
    expect(screen.getByRole("link", { name: /^login$/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /register/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /logout/i })).not.toBeInTheDocument();
  });

  it("calls logout when the logout button is clicked", () => {
    const logout = vi.fn();
    useAuth.mockReturnValue({
      isAuthenticated: true,
      isAdmin: false,
      user: { name: "Asha" },
      logout,
    });
    renderNav();
    fireEvent.click(screen.getByRole("button", { name: /logout/i }));
    expect(logout).toHaveBeenCalled();
  });

  it("opens mobile menu when hamburger is toggled", () => {
    useAuth.mockReturnValue({
      isAuthenticated: true,
      isAdmin: false,
      user: { name: "Asha" },
      logout: vi.fn(),
    });
    renderNav();
    const toggle = screen.getByRole("button", { name: /menu/i });
    fireEvent.click(toggle);
    const mobileEvents = screen.getAllByRole("link", { name: /^events$/i });
    expect(mobileEvents.length).toBeGreaterThan(0);
  });
});
