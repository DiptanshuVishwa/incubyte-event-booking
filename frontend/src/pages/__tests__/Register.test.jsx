import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import Register from "../Register";
import { useAuth } from "../../context/AuthContext";

vi.mock("../../context/AuthContext");

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={["/register"]}>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<LoginStateProbe />} />
      </Routes>
    </MemoryRouter>
  );
}

function LoginStateProbe() {
  const location = useLocation();
  return (
    <div>
      <p>Login page</p>
      <p>{location.state?.registeredEmail}</p>
      <p>{location.state?.message}</p>
    </div>
  );
}

describe("Register", () => {
  it("renders name, email, password fields and no role selector", () => {
    useAuth.mockReturnValue({ register: vi.fn() });
    renderRegister();
    expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument();
  });

  it("validates name and password length before submit", async () => {
    useAuth.mockReturnValue({ register: vi.fn() });
    renderRegister();
    await userEvent.type(screen.getByLabelText(/name/i), "  ");
    await userEvent.type(screen.getByLabelText(/email/i), "a@b.dev");
    await userEvent.type(screen.getByLabelText(/password/i), "short");
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByText(/name is required/i)).toBeInTheDocument();
  });

  it("submits registration and redirects to login page", async () => {
    const register = vi.fn().mockResolvedValue({ id: "u1" });
    useAuth.mockReturnValue({ register });
    renderRegister();
    await userEvent.type(screen.getByLabelText(/name/i), "Asha");
    await userEvent.type(screen.getByLabelText(/email/i), "asha@test.dev");
    await userEvent.type(screen.getByLabelText(/password/i), "secret123");
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() =>
      expect(register).toHaveBeenCalledWith({
        name: "Asha",
        email: "asha@test.dev",
        password: "secret123",
      })
    );
    expect(await screen.findByText(/login page/i)).toBeInTheDocument();
    expect(screen.getByText("asha@test.dev")).toBeInTheDocument();
    expect(screen.getByText(/account created/i)).toBeInTheDocument();
  });

  it("shows backend conflict error for duplicate email", async () => {
    const register = vi.fn().mockRejectedValue({
      response: { data: { error: { code: "CONFLICT", message: "Email is already registered" } } },
    });
    useAuth.mockReturnValue({ register });
    renderRegister();
    await userEvent.type(screen.getByLabelText(/name/i), "Asha");
    await userEvent.type(screen.getByLabelText(/email/i), "taken@test.dev");
    await userEvent.type(screen.getByLabelText(/password/i), "secret123");
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/already registered/i);
  });
});
