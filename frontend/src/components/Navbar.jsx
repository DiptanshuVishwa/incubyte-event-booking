import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Menu, X, Ticket, LayoutDashboard, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    navigate("/login");
  };

  const linkClasses = ({ isActive }) =>
    `px-4 py-2 rounded-full text-sm font-medium transition-colors ${
      isActive ? "text-accent-500" : "text-ink-dim hover:text-ink"
    }`;

  return (
    <header className="sticky top-0 z-50 border-b border-base-800/60 bg-base-950/95 backdrop-blur">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8"
      >
        <Link
          to="/"
          className="font-display text-xl font-700 tracking-tight text-ink"
          onClick={() => setMobileOpen(false)}
        >
          AFTER<span className="text-accent-500">HOURS</span>
        </Link>

        <div className="hidden items-center gap-2 md:flex">
          {isAuthenticated ? (
            <>
              <NavLink to="/events" className={linkClasses}>
                Events
              </NavLink>
              <NavLink to="/bookings" className={linkClasses}>
                My Bookings
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={linkClasses}>
                  Dashboard
                </NavLink>
              )}
              <span className="mx-2 text-sm text-ink-dim">{user?.name}</span>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-full border border-base-700 px-4 py-2 text-sm text-ink-dim transition-colors hover:border-accent-500 hover:text-accent-500"
              >
                <LogOut className="h-4 w-4" aria-hidden />
                Logout
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={linkClasses}>
                Login
              </NavLink>
              <Link
                to="/register"
                className="rounded-full bg-accent-500 px-5 py-2 text-sm font-semibold text-base-950 transition-colors hover:bg-accent-400"
              >
                Register
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          aria-label="Toggle menu"
          aria-expanded={mobileOpen}
          className="rounded-md p-2 text-ink md:hidden"
          onClick={() => setMobileOpen((open) => !open)}
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </nav>

      {mobileOpen && (
        <div className="border-t border-base-800/60 bg-base-950 md:hidden">
          <div className="flex flex-col gap-1 px-4 py-4">
            {isAuthenticated ? (
              <>
                <Link to="/events" className="px-3 py-2 text-ink" onClick={() => setMobileOpen(false)}>
                  Events
                </Link>
                <Link to="/bookings" className="px-3 py-2 text-ink" onClick={() => setMobileOpen(false)}>
                  My Bookings
                </Link>
                {isAdmin && (
                  <Link to="/admin" className="px-3 py-2 text-ink" onClick={() => setMobileOpen(false)}>
                    Dashboard
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  className="mt-2 inline-flex items-center gap-2 px-3 py-2 text-left text-accent-500"
                >
                  <LogOut className="h-4 w-4" aria-hidden />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="px-3 py-2 text-ink" onClick={() => setMobileOpen(false)}>
                  Login
                </Link>
                <Link to="/register" className="px-3 py-2 text-accent-500" onClick={() => setMobileOpen(false)}>
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
