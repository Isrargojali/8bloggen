// client/src/pages/Login.jsx

import React, { useState, useContext, useEffect, useRef } from "react";
import { useNavigate, useLocation, useSearchParams, Link } from "react-router-dom";
import axios from "../api/axios";
import { AuthContext } from "../context/AuthContext";
import SEO from "../components/common/SEO";

function sanitizeReturnTo(url) {
  if (!url || typeof url !== "string") return null;
  // Must start with single slash, not protocol-relative double slash
  if (!url.startsWith("/") || url.startsWith("//")) return null;
  // Disallow backslashes and protocol injections
  if (url.includes("\\") || url.startsWith("/http:") || url.startsWith("/https:")) return null;
  return url;
}

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const emailInputRef = useRef(null);
  const passwordInputRef = useRef(null);
  const errorSummaryRef = useRef(null);

  const { user, login } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const rawReturnTo = searchParams.get("returnTo") || location.state?.from?.pathname;
  const returnTo = sanitizeReturnTo(rawReturnTo);

  // If already authenticated, redirect to appropriate destination (server-side role logic)
  useEffect(() => {
    if (user) {
      if (user.role === "admin" || user.isAdmin) {
        navigate(returnTo && returnTo.startsWith("/internal") ? returnTo : "/internal", { replace: true });
      } else if (user.role === "moderator") {
        navigate(returnTo && returnTo.startsWith("/internal/moderation") ? returnTo : "/internal/moderation", { replace: true });
      } else {
        navigate(returnTo && !returnTo.startsWith("/internal") ? returnTo : "/workspace", { replace: true });
      }
    }
  }, [user, navigate, returnTo]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    // Field-level validations on submit (R6)
    const errs = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errs.email = "Please enter your email address.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errs.email = "Please enter a valid email address.";
    }

    if (!password) {
      errs.password = "Please enter your password.";
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      if (errs.email) {
        emailInputRef.current?.focus();
      } else if (errs.password) {
        passwordInputRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setLoading(true);

    try {
      const response = await axios.post("/auth/login", {
        email: trimmedEmail.toLowerCase(),
        password,
      });

      const { user: userData, token } = response.data;

      if (token && userData) {
        login(token, userData);

        // Role-based destination evaluated securely on response
        const isAdmin = userData.role === "admin" || userData.isAdmin === true;
        const isModerator = userData.role === "moderator";

        if (isAdmin) {
          const dest = returnTo && returnTo.startsWith("/internal") ? returnTo : "/internal";
          navigate(dest, { replace: true });
        } else if (isModerator) {
          const dest = returnTo && returnTo.startsWith("/internal/moderation") ? returnTo : "/internal/moderation";
          navigate(dest, { replace: true });
        } else {
          const dest = returnTo && !returnTo.startsWith("/internal") ? returnTo : "/workspace";
          navigate(dest, { replace: true });
        }
      }
    } catch (err) {
      const status = err.response?.status;
      const serverMsg = (err.response?.data?.error || err.response?.data?.message || "").toLowerCase();

      // Distinct calm rate limit error (R6)
      if (status === 429 || serverMsg.includes("too many") || serverMsg.includes("rate limit") || serverMsg.includes("wait")) {
        setError("Too many sign-in attempts. Please wait a few minutes before trying again.");
      } else if (status === 400 || status === 401 || serverMsg.includes("invalid") || serverMsg.includes("match") || serverMsg.includes("not found")) {
        // Plain language error without leaking whether email or password failed (R6)
        setError("That email or password doesn't match an account.");
      } else if (err.response?.data?.error) {
        setError(err.response.data.error);
      } else {
        setError("Unable to sign in right now. Please check your connection and try again.");
      }

      // Announce error and shift programmatic focus for screen readers & keyboard (R7)
      setTimeout(() => {
        errorSummaryRef.current?.focus();
      }, 50);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex-1 flex flex-col justify-center items-center py-24 sm:py-28 px-4 sm:px-6 overflow-hidden bg-[var(--paper)]">
      <SEO
        title="Sign In — 8bloggen"
        description="Sign in to your 8bloggen account to write, edit, or administer reference articles."
        noindex={true}
      />

      {/* Subtle Topographic Contour Line Texture at reduced opacity behind card (R5) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-[0.08] flex items-center justify-center overflow-hidden"
      >
        <svg
          className="w-[1100px] h-full text-[var(--line)] stroke-current scale-110"
          viewBox="0 0 1000 400"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M-50,220 C150,160 300,280 500,200 C700,120 850,240 1050,180" strokeWidth="1" />
          <path d="M-50,250 C180,190 320,310 520,230 C720,150 870,270 1050,210" strokeWidth="1" />
          <path d="M-50,280 C200,220 340,340 540,260 C740,180 890,300 1050,240" strokeWidth="1" />
          <path d="M-50,190 C120,130 280,250 480,170 C680,90 830,210 1050,150" strokeWidth="1" strokeDasharray="3 3" />
          <path d="M-50,310 C220,250 360,370 560,290 C760,210 910,330 1050,270" strokeWidth="1" />
          <path d="M-50,340 C240,280 380,400 580,320 C780,240 930,360 1050,300" strokeWidth="1" strokeDasharray="4 4" />
        </svg>
      </div>

      <div className="relative w-full max-w-[400px] z-10">
        {/* Editorial Heading Block (R4, R8) */}
        <div className="text-center mb-8">
          <h1 className="font-serif text-2xl sm:text-[1.75rem] font-normal text-[var(--ink)] tracking-tight">
            Sign in to your account.
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
            Sign in to write, edit, or administer the 8bloggen reference.
          </p>
        </div>

        {/* Auth Card: 1px --line border, 4px radius, 32-40px padding, no drop shadows (R8) */}
        <div className="bg-white border border-[var(--line)] rounded-[4px] p-8 sm:p-10 shadow-none">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {/* Email Field (R3, R7) */}
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-[var(--ink)] mb-1.5"
              >
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                ref={emailInputRef}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: "" }));
                  if (error) setError("");
                }}
                placeholder="name@example.com"
                className={`w-full px-3.5 py-2.5 text-sm bg-white border ${fieldErrors.email
                  ? "border-rose-600 focus:border-rose-600 focus:ring-rose-500/20"
                  : "border-[var(--line)] focus:border-[var(--accent)] focus:ring-[var(--accent)]/20"
                  } rounded-[4px] text-[var(--ink)] placeholder-[var(--muted)]/60 focus:outline-none focus:ring-2 transition-colors`}
                aria-invalid={!!fieldErrors.email}
                aria-describedby={fieldErrors.email ? "email-error" : undefined}
              />
              {fieldErrors.email && (
                <p id="email-error" className="mt-1.5 text-xs text-rose-700">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            {/* Password Field with Show/Hide Toggle (R3, R7) */}
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-[var(--ink)] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  ref={passwordInputRef}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: "" }));
                    if (error) setError("");
                  }}
                  placeholder="Your password"
                  className={`w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border ${fieldErrors.password
                    ? "border-rose-600 focus:border-rose-600 focus:ring-rose-500/20"
                    : "border-[var(--line)] focus:border-[var(--accent)] focus:ring-[var(--accent)]/20"
                    } rounded-[4px] text-[var(--ink)] placeholder-[var(--muted)]/60 focus:outline-none focus:ring-2 transition-colors`}
                  aria-invalid={!!fieldErrors.password}
                  aria-describedby={fieldErrors.password ? "password-error" : undefined}
                />
                {/* Show/Hide password toggle: accessible name & aria-pressed (R3, R7) */}
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 cursor-pointer text-[var(--muted)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-2 rounded-[2px]"
                >
                  {showPassword ? (
                    <svg
                      className="w-4 h-4 text-[var(--muted)] hover:text-[var(--ink)]"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88"
                      />
                    </svg>
                  ) : (
                    <svg
                      className="w-4 h-4 text-[var(--muted)] hover:text-[var(--ink)]"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                    </svg>
                  )}
                </button>
              </div>

              {fieldErrors.password && (
                <p id="password-error" className="mt-1.5 text-xs text-rose-700">
                  {fieldErrors.password}
                </p>
              )}

              {/* Forgot password link: right-aligned in logical tab order (R3, R7) */}
              <div className="flex justify-end mt-2">
                <Link
                  to="/reset-password"
                  className="text-xs text-[var(--accent)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-2 rounded-[2px]"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            {/* Inline Error Announcement (R6, R7) */}
            {error && (
              <div
                ref={errorSummaryRef}
                tabIndex={-1}
                role="alert"
                aria-live="assertive"
                className="p-3 text-xs leading-relaxed rounded-[4px] bg-rose-50 border border-rose-200 text-rose-800 focus:outline-none focus:ring-1 focus:ring-rose-500"
              >
                {error}
              </div>
            )}

            {/* Primary Action: Solid Navy Button (R3, R6, R8) */}
            <div className="pt-1">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-medium rounded-[4px] text-[var(--paper)] bg-[var(--ink)] hover:bg-[#1a2c47] focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading && (
                  <svg
                    className="animate-spin h-4 w-4 text-[var(--paper)]"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v8H4z"
                    />
                  </svg>
                )}
                <span>{loading ? "Signing in…" : "Sign in"}</span>
              </button>
            </div>
          </form>

          {/* Footer Link Block: One accent color only (R4) */}
          <div className="mt-6 pt-6 border-t border-[var(--line)] text-center text-xs text-[var(--muted)]">
            <span>New to 8bloggen? </span>
            <Link
              to="/signup"
              className="text-[var(--accent)] hover:underline font-medium ml-0.5 focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-2 rounded-[2px]"
            >
              Create an account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
