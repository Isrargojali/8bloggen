import React, { useState, useContext, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import axios from "../api/axios";
import { AuthContext } from "../context/AuthContext";
import SEO from "../components/common/SEO";

export default function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { user, login } = useContext(AuthContext);
  const navigate = useNavigate();

  // If already logged in, redirect to workspace
  useEffect(() => {
    if (user) {
      navigate("/workspace", { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Please enter your full name.");
      return;
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!password || password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post("/auth/signup", {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });

      const { user: userData, token } = response.data;

      if (token && userData) {
        login(token, userData);
        navigate("/workspace", { replace: true });
      } else {
        navigate("/login", { replace: true });
      }
    } catch (err) {
      const msg = err.response?.data?.error || err.response?.data?.message || "Failed to create account. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 bg-[var(--color-page,#FDFBF7)]">
      <SEO
        title="Create Contributor Account — 8bloggen"
        description="Join 8bloggen as a contributor to publish verified references and articles on Gilgit-Baltistan."
        noindex={true}
      />

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center">
          <Link to="/" className="inline-block">
            <span className="font-editorial text-3xl font-semibold tracking-tight text-[var(--color-ink,#111827)] hover:opacity-80 transition-opacity">
              8bloggen
            </span>
          </Link>
          <h1 className="mt-4 text-2xl font-editorial font-bold text-[var(--color-ink,#111827)]">
            Create Contributor Account
          </h1>
          <p className="mt-2 text-xs text-[var(--color-text-muted,#6B7280)] leading-relaxed">
            Join the Gilgit&#x2011;Baltistan living reference. Draft articles, cite primary sources, and submit for editorial verification.
          </p>
        </div>

        <div className="mt-8 bg-[var(--color-surface,#FFFFFF)] py-6 sm:py-8 px-4 sm:px-10 border border-[var(--color-border,#E5E7EB)] rounded-lg shadow-sm">
          {error && (
            <div
              role="alert"
              className="mb-6 p-3.5 rounded text-sm bg-rose-50 border border-rose-200 text-rose-800 flex items-start space-x-2"
            >
              <span className="font-bold shrink-0">&bull;</span>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="full-name"
                className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text,#374151)]"
              >
                Full Name or Contributor Byline
              </label>
              <div className="mt-1.5">
                <input
                  id="full-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Dr. Sher Khan"
                  className="w-full px-3.5 py-2.5 text-sm bg-[var(--color-surface,#FFFFFF)] border border-[var(--color-border,#D1D5DB)] rounded text-[var(--color-ink,#111827)] placeholder-slate-400 focus:outline-none focus:border-[var(--color-brand,#0F766E)] focus:ring-1 focus:ring-[var(--color-brand,#0F766E)] transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="email-address"
                className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text,#374151)]"
              >
                Email Address
              </label>
              <div className="mt-1.5">
                <input
                  id="email-address"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-[var(--color-surface,#FFFFFF)] border border-[var(--color-border,#D1D5DB)] rounded text-[var(--color-ink,#111827)] placeholder-slate-400 focus:outline-none focus:border-[var(--color-brand,#0F766E)] focus:ring-1 focus:ring-[var(--color-brand,#0F766E)] transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text,#374151)]"
              >
                Password (min. 8 characters)
              </label>
              <div className="mt-1.5">
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
                  className="w-full px-3.5 py-2.5 text-sm bg-[var(--color-surface,#FFFFFF)] border border-[var(--color-border,#D1D5DB)] rounded text-[var(--color-ink,#111827)] placeholder-slate-400 focus:outline-none focus:border-[var(--color-brand,#0F766E)] focus:ring-1 focus:ring-[var(--color-brand,#0F766E)] transition-colors"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-medium rounded text-white bg-[var(--color-ink,#111827)] hover:bg-black focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {loading ? "Creating Account..." : "Create Contributor Account"}
              </button>
            </div>
          </form>

          {/* Account Types & Role Guide */}
          <div className="mt-6 pt-5 border-t border-[var(--color-border,#E5E7EB)] space-y-3">
            <div className="text-center text-xs text-[var(--color-text-muted,#6B7280)]">
              <span>Already registered? </span>
              <Link
                to="/login"
                className="font-semibold text-[var(--color-brand,#0F766E)] hover:underline"
              >
                Sign In
              </Link>
            </div>

            <div className="p-3.5 rounded bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-2">
              <p className="font-semibold text-slate-800">
                8bloggen Role &amp; Access Overview:
              </p>
              <ul className="space-y-1.5 list-disc list-inside">
                <li>
                  <strong className="text-slate-800">Readers:</strong> No account required. All published reference articles, category archives, and search are free to read.
                </li>
                <li>
                  <strong className="text-slate-800">Contributors:</strong> Signing up above creates a Contributor account to draft articles and submit citations.
                </li>
                <li>
                  <strong className="text-slate-800">Admins &amp; Staff:</strong> Platform Administrator accounts can register via the Admin Portal using the server secret key, or be provisioned internally.
                </li>
              </ul>
              <div className="pt-1.5 border-t border-slate-200 text-center flex items-center justify-center gap-3 text-xs">
                <Link
                  to="/admin/login"
                  className="text-purple-700 hover:text-purple-900 font-medium hover:underline"
                >
                  Admin Sign In &rarr;
                </Link>
                <span className="text-slate-300">&bull;</span>
                <Link
                  to="/admin/signup"
                  className="text-purple-700 hover:text-purple-900 font-semibold hover:underline"
                >
                  Create Admin Account &rarr;
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 text-center text-[11px] text-[var(--color-text-muted,#9CA3AF)]">
          By signing up, you agree to 8bloggen Editorial Guidelines and Source Verification Standards.
        </div>
      </div>
    </div>
  );
}
