import { Link, Navigate, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import { LoadingSkeleton } from "./components/StateViews";
import { useAuth } from "./context/AuthContext";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import EventDetailPage from "./pages/EventDetailPage";
import EventsPage from "./pages/EventsPage";
import Login from "./pages/Login";
import MyBookingsPage from "./pages/MyBookingsPage";
import Register from "./pages/Register";
import AdminRoute from "./routes/AdminRoute";
import ProtectedRoute from "./routes/ProtectedRoute";

function RootRedirect() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <LoadingSkeleton lines={5} />
      </div>
    );
  }

  return <Navigate to={isAuthenticated ? "/events" : "/login"} replace />;
}

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-20 text-center">
      <p className="font-display text-6xl font-bold text-accent-500">404</p>
      <h1 className="mt-4 font-display text-3xl font-bold text-ink">
        Page not found
      </h1>
      <p className="mt-3 text-ink-dim">
        The page you requested does not exist.
      </p>
      <Link
        to="/"
        className="mt-8 inline-flex rounded-full bg-accent-500 px-6 py-3 font-semibold text-base-950 hover:bg-accent-400"
      >
        Go home
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/events"
          element={
            <ProtectedRoute>
              <EventsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/:id"
          element={
            <ProtectedRoute>
              <EventDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bookings"
          element={
            <ProtectedRoute>
              <MyBookingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminDashboardPage />
            </AdminRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
