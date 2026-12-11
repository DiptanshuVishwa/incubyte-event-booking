import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "../ProtectedRoute";
import AdminRoute from "../AdminRoute";
import { useAuth } from "../../context/AuthContext";

vi.mock("../../context/AuthContext");

function renderAt(path, routes) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<div>Login page</div>} />
        {routes}
      </Routes>
    </MemoryRouter>
  );
}

describe("ProtectedRoute", () => {
  it("shows loading state while auth is bootstrapping", () => {
    useAuth.mockReturnValue({ isAuthenticated: false, isLoading: true });
    renderAt("/events", [
      <Route key="p" path="/events" element={<ProtectedRoute><div>Secret</div></ProtectedRoute>} />,
    ]);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByText("Secret")).not.toBeInTheDocument();
  });

  it("renders children for authenticated users", () => {
    useAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    renderAt("/events", [
      <Route key="p" path="/events" element={<ProtectedRoute><div>Secret</div></ProtectedRoute>} />,
    ]);
    expect(screen.getByText("Secret")).toBeInTheDocument();
  });

  it("redirects unauthenticated users to login", () => {
    useAuth.mockReturnValue({ isAuthenticated: false, isLoading: false });
    renderAt("/events", [
      <Route key="p" path="/events" element={<ProtectedRoute><div>Secret</div></ProtectedRoute>} />,
    ]);
    expect(screen.getByText("Login page")).toBeInTheDocument();
    expect(screen.queryByText("Secret")).not.toBeInTheDocument();
  });
});

describe("AdminRoute", () => {
  it("renders children for admins", () => {
    useAuth.mockReturnValue({ isAuthenticated: true, isLoading: false, isAdmin: true });
    renderAt("/admin", [
      <Route key="a" path="/admin" element={<AdminRoute><div>Admin panel</div></AdminRoute>} />,
    ]);
    expect(screen.getByText("Admin panel")).toBeInTheDocument();
  });

  it("redirects non-admin authenticated users away", () => {
    useAuth.mockReturnValue({ isAuthenticated: true, isLoading: false, isAdmin: false });
    renderAt("/admin", [
      <Route key="a" path="/admin" element={<AdminRoute><div>Admin panel</div></AdminRoute>} />,
    ]);
    expect(screen.getByText("Login page")).toBeInTheDocument();
    expect(screen.queryByText("Admin panel")).not.toBeInTheDocument();
  });

  it("redirects unauthenticated users away", () => {
    useAuth.mockReturnValue({ isAuthenticated: false, isLoading: false, isAdmin: false });
    renderAt("/admin", [
      <Route key="a" path="/admin" element={<AdminRoute><div>Admin panel</div></AdminRoute>} />,
    ]);
    expect(screen.getByText("Login page")).toBeInTheDocument();
  });
});
