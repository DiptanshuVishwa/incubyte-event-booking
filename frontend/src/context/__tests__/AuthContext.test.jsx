import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider, useAuth } from "../AuthContext";
import { authApi } from "../../lib/api";

vi.mock("../../lib/api", () => ({
  authApi: {
    register: vi.fn(),
    login: vi.fn(),
    me: vi.fn(),
  },
  eventsApi: {},
  bookingsApi: {},
}));

const { setAuthToken, setUnauthorizedHandler } = vi.hoisted(() => ({
  setAuthToken: vi.fn(),
  setUnauthorizedHandler: vi.fn(),
}));

vi.mock("../../lib/apiClient", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, setAuthToken, setUnauthorizedHandler };
});

const { saveToken, clearToken } = vi.hoisted(() => ({
  saveToken: vi.fn(),
  clearToken: vi.fn(),
}));

vi.mock("../../lib/tokenStorage", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, saveToken, clearToken };
});

function renderWithProviders() {
  return renderHook(() => useAuth(), {
    wrapper: ({ children }) => (
      <MemoryRouter>
        <AuthProvider>{children}</AuthProvider>
      </MemoryRouter>
    ),
  });
}

const fakeUser = { id: "u1", name: "Asha", email: "asha@test.dev", role: "USER" };
const fakeAdmin = { id: "a1", name: "Admin", email: "admin@test.dev", role: "ADMIN" };

describe("AuthContext", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("starts with no user and not loading after bootstrap", async () => {
    authApi.me.mockRejectedValueOnce(new Error("no token"));
    const { result } = renderWithProviders();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.isAdmin).toBe(false);
  });

  it("restores an existing session from stored token", async () => {
    localStorage.setItem("afterhours.auth_token", "stored-token");
    authApi.me.mockResolvedValueOnce(fakeUser);
    const { result } = renderWithProviders();
    await waitFor(() => expect(result.current.user?.id).toBe("u1"));
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.isAdmin).toBe(false);
  });

  it("clears auth state when the restored session is expired", async () => {
    localStorage.setItem("afterhours.auth_token", "expired-token");
    authApi.me.mockRejectedValueOnce(
      Object.assign(new Error("expired"), { response: { status: 401 } })
    );
    const { result } = renderWithProviders();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.user).toBeNull();
    expect(clearToken).toHaveBeenCalled();
    expect(setAuthToken).toHaveBeenCalledWith(null);
  });

  it("preserves the stored token when session bootstrap has a temporary network error", async () => {
    localStorage.setItem("afterhours.auth_token", "network-token");
    authApi.me.mockRejectedValueOnce(
      Object.assign(new Error("Network Error"), { request: {} })
    );
    const { result } = renderWithProviders();

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.user).toBeNull();
    expect(localStorage.getItem("afterhours.auth_token")).toBe("network-token");
    expect(clearToken).not.toHaveBeenCalled();
    expect(setAuthToken).toHaveBeenCalledWith(null);
  });

  it("login stores token, sets user and wires auth header", async () => {
    authApi.me.mockRejectedValueOnce(new Error("bootstrap: no session"));
    authApi.login.mockResolvedValueOnce({ token: "tok123", user: fakeUser });
    const { result } = renderWithProviders();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.login({ email: "asha@test.dev", password: "secret123" });
    });

    expect(authApi.login).toHaveBeenCalledWith({
      email: "asha@test.dev",
      password: "secret123",
    });
    expect(saveToken).toHaveBeenCalledWith("tok123");
    expect(setAuthToken).toHaveBeenCalledWith("tok123");
    expect(result.current.user).toEqual(fakeUser);
    expect(result.current.isAuthenticated).toBe(true);
  });

  it("login rejects when credentials are wrong and user stays null", async () => {
    authApi.me.mockRejectedValueOnce(new Error("bootstrap: no session"));
    authApi.login.mockRejectedValueOnce(
      Object.assign(new Error("Invalid email or password"), { status: 401 })
    );
    const { result } = renderWithProviders();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await expect(
      act(async () => {
        await result.current.login({ email: "x@x.dev", password: "wrong" });
      })
    ).rejects.toThrow("Invalid email or password");

    expect(result.current.user).toBeNull();
    expect(saveToken).not.toHaveBeenCalled();
  });

  it("register calls API without token handling and returns user", async () => {
    authApi.me.mockRejectedValueOnce(new Error("bootstrap: no session"));
    authApi.register.mockResolvedValueOnce(fakeUser);
    const { result } = renderWithProviders();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const user = await act(async () =>
      result.current.register({ name: "Asha", email: "asha@test.dev", password: "secret123" })
    );

    expect(authApi.register).toHaveBeenCalledWith({
      name: "Asha",
      email: "asha@test.dev",
      password: "secret123",
    });
    expect(user.id).toBe("u1");
    expect(result.current.user).toBeNull(); // not logged in automatically
  });

  it("logout clears user and token", async () => {
    authApi.me.mockRejectedValueOnce(new Error("bootstrap: no session"));
    const { result } = renderWithProviders();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.logout();
    });

    expect(result.current.user).toBeNull();
    expect(clearToken).toHaveBeenCalled();
    expect(setAuthToken).toHaveBeenCalledWith(null);
  });

  it("isAdmin is true only for ADMIN role", async () => {
    localStorage.setItem("afterhours.auth_token", "admin-token");
    authApi.me.mockResolvedValueOnce(fakeAdmin);
    const { result } = renderWithProviders();
    await waitFor(() => expect(result.current.user?.role).toBe("ADMIN"));
    expect(result.current.isAdmin).toBe(true);
  });
});
