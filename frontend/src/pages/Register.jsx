import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, Lock, User, AlertCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { extractErrorMessage } from "../lib/errors";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = "Name is required";
    if (!form.email.trim()) next.email = "Email is required";
    if (!form.password) {
      next.password = "Password is required";
    } else if (form.password.length < 8) {
      next.password = "Password must be at least 8 characters long";
    }
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      await register(form);
      navigate("/login", {
        state: { registeredEmail: form.email, message: "Account created. Please log in." },
      });
    } catch (err) {
      setServerError(extractErrorMessage(err, "Registration failed. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name) => ({
    value: form[name],
    onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })),
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  return (
    <div className="flex min-h-[calc(100vh-73px)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="rounded-2xl border border-base-800 bg-base-900 p-8 shadow-2xl shadow-black/40">
          <h1 className="font-display text-3xl font-bold text-ink">Create your account</h1>
          <p className="mt-2 text-sm text-ink-dim">
            Discover and book the best events around you.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
            {serverError && (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                {serverError}
              </div>
            )}

            <div>
              <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-ink">Name</label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-base-700" aria-hidden />
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  className="w-full rounded-lg border border-base-700 bg-base-850 py-2.5 pl-10 pr-4 text-ink placeholder-base-700 focus:border-accent-500 focus:outline-none focus:ring-1 focus:ring-accent-500"
                  placeholder="Your full name"
                  {...field("name")}
                />
              </div>
              {errors.name && <p id="name-error" className="mt-1 text-sm text-red-400">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="reg-email" className="mb-1.5 block text-sm font-medium text-ink">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-base-700" aria-hidden />
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  className="w-full rounded-lg border border-base-700 bg-base-850 py-2.5 pl-10 pr-4 text-ink placeholder-base-700 focus:border-accent-500 focus:outline-none focus:ring-1 focus:ring-accent-500"
                  placeholder="you@example.com"
                  {...field("email")}
                />
              </div>
              {errors.email && <p id="email-error" className="mt-1 text-sm text-red-400">{errors.email}</p>}
            </div>

            <div>
              <label htmlFor="reg-password" className="mb-1.5 block text-sm font-medium text-ink">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-base-700" aria-hidden />
                <input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  className="w-full rounded-lg border border-base-700 bg-base-850 py-2.5 pl-10 pr-4 text-ink placeholder-base-700 focus:border-accent-500 focus:outline-none focus:ring-1 focus:ring-accent-500"
                  placeholder="At least 8 characters"
                  {...field("password")}
                />
              </div>
              {errors.password && <p id="password-error" className="mt-1 text-sm text-red-400">{errors.password}</p>}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-accent-500 py-3 font-semibold text-base-950 transition-colors hover:bg-accent-400 disabled:opacity-50"
            >
              {submitting ? "Creating account…" : "Create account"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-dim">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-accent-500 hover:text-accent-400">
              Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
