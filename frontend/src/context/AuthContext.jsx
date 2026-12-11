import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { authApi } from "../lib/api";
import { setAuthToken, setUnauthorizedHandler } from "../lib/apiClient";
import { loadToken, saveToken, clearToken } from "../lib/tokenStorage";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  const logout = useCallback(() => {
    setUser(null);
    clearToken();
    setAuthToken(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
    });
  }, [logout]);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      const token = loadToken();
      if (!token) {
        setIsLoading(false);
        return;
      }
      setAuthToken(token);
      try {
        const me = await authApi.me();
        if (!cancelled) setUser(me);
      } catch (error) {
        if (error?.response?.status === 401) {
          clearToken();
        }
        setAuthToken(null);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const { token, user: loggedInUser } = await authApi.login(credentials);
    saveToken(token);
    setAuthToken(token);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const register = useCallback(async (payload) => {
    // Backend does not return a token — user must log in separately.
    const registeredUser = await authApi.register(payload);
    return registeredUser;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        isAdmin: user?.role === "ADMIN",
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
