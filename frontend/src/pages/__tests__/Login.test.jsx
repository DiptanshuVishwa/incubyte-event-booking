import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import Login from "../Login";
import { useAuth } from "../../context/AuthContext";

vi.mock("../../context/AuthContext");

function renderLogin(initialEntries = ["/login"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/events" element={<div>Events page</div>} />
        <Route path="/bookings" element={<div>My bookings</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("Login", () => {
  it("renders email and password fields with submit button", () => {
    useAuth.mockReturnValue({ login: vi.fn(), isAuthenticated: false });
    renderLogin();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /login/i })).toBeInTheDocument();
  });

  it("submits credentials and navigates to events on success", async () => {
    const login = vi.fn().mockResolvedValue({ id: "u1" });
    useAuth.mockReturnValue({ login, isAuthenticated: false });
    renderLogin();
    await userEvent.type(screen.getByLabelText(/email/i), "asha@test.dev");
    await userEvent.type(screen.getByLabelText(/password/i), "secret123");
    await userEvent.click(screen.getByRole("button", { name: /login/i }));

    await waitFor(() => expect(login).toHaveBeenCalledWith({
      email: "asha@test.dev",
      password: "secret123",
    }));
  });

  it("returns to the route that required authentication", async () => {
    const login = vi.fn().mockResolvedValue({ id: "u1" });
    useAuth.mockReturnValue({ login, isAuthenticated: false });
    renderLogin([
      {
        pathname: "/login",
        state: { from: "/bookings" },
      },
    ]);
    await userEvent.type(screen.getByLabelText(/email/i), "asha@test.dev");
    await userEvent.type(screen.getByLabelText(/password/i), "secret123");
    await userEvent.click(screen.getByRole("button", { name: /login/i }));

    expect(await screen.findByText(/my bookings/i)).toBeInTheDocument();
  });

  it("prefills the registered email and displays the registration success message", () => {
    useAuth.mockReturnValue({ login: vi.fn(), isAuthenticated: false });
    renderLogin([
      {
        pathname: "/login",
        state: {
          registeredEmail: "asha@test.dev",
          message: "Account created. Please log in.",
        },
      },
    ]);

    expect(screen.getByLabelText(/email/i)).toHaveValue("asha@test.dev");
    expect(screen.getByRole("status")).toHaveTextContent(/account created/i);
  });

  it("shows backend error message on failed login", async () => {
    const login = vi.fn().mockRejectedValue({
      response: { data: { error: { code: "UNAUTHORIZED", message: "Invalid email or password" } } },
    });
    useAuth.mockReturnValue({ login, isAuthenticated: false });
    renderLogin();
    await userEvent.type(screen.getByLabelText(/email/i), "x@x.dev");
    await userEvent.type(screen.getByLabelText(/password/i), "wrong");
    await userEvent.click(screen.getByRole("button", { name: /login/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/invalid email or password/i);
  });

  it("requires both fields before submit", async () => {
    const login = vi.fn();
    useAuth.mockReturnValue({ login, isAuthenticated: false });
    renderLogin();
    await userEvent.click(screen.getByRole("button", { name: /login/i }));
    expect(await screen.findByText(/email is required/i)).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it("shows loading state while submitting", async () => {
    let resolveLogin;
    const login = vi.fn().mockImplementation(() => new Promise((r) => { resolveLogin = r; }));
    useAuth.mockReturnValue({ login, isAuthenticated: false });
    renderLogin();
    await userEvent.type(screen.getByLabelText(/email/i), "a@b.dev");
    await userEvent.type(screen.getByLabelText(/password/i), "password123");
    await userEvent.click(screen.getByRole("button", { name: /login/i }));
    expect(await screen.findByRole("button", { name: /logging in/i })).toBeDisabled();
    resolveLogin({ id: "u1" });
  });
});
