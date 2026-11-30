"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ChevronDown, Loader2, LogIn } from "lucide-react";
import { PasswordInput } from "@/components/PasswordInput";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDemoHelp, setShowDemoHelp] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier,
          password,
          rememberMe,
          next: nextPath || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed. Please check your credentials.");
        return;
      }
      router.push(data.redirectTo || "/dashboard/member");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-md mx-auto w-full">
      <div className="rounded-3xl bg-white border border-neutral-200 p-7 sm:p-9 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <img
            src="/assets/images/foundation-logo.png"
            alt="Nana Bene I Foundation"
            className="h-20 w-auto max-w-full mx-auto object-contain"
          />
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
            Member Login
          </h1>
          <p className="text-sm text-neutral-600">
            Sign in with your email address or username to access your dashboard, check
            your learning-platform statuses, and manage renewals.
          </p>
        </div>

        {nextPath && (
          <div className="rounded-xl bg-plum/8 border border-plum/20 px-4 py-2.5 text-xs text-plum font-medium">
            Sign in to continue to <span className="font-mono">{nextPath}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800 flex items-start gap-2.5"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-identifier" className="block text-sm font-semibold text-charcoal mb-1.5">
              Email or Username
            </label>
            <input
              id="login-identifier"
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="you@example.com or username"
              className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm text-charcoal focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="block text-sm font-semibold text-charcoal">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-bold text-plum hover:text-coral transition-colors"
              >
                Forgot your password?
              </Link>
            </div>
            <PasswordInput
              id="login-password"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
              placeholder="Enter your password"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-neutral-700 cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded border-neutral-300 text-coral focus:ring-coral"
            />
            <span>Remember me on this device (30 days)</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-coral hover:bg-coral-dark disabled:opacity-60 text-white font-bold text-sm sm:text-base shadow-sm transition-colors cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </>
            )}
          </button>
        </form>

        <div className="pt-4 border-t border-neutral-200 text-center space-y-2 text-sm text-neutral-600">
          <p>
            Need a new membership account?{" "}
            <Link href="/join-membership" className="font-bold text-coral hover:underline">
              Join Membership
            </Link>
          </p>
          <p className="text-xs text-neutral-500">
            Enrolled as a beneficiary by an approved Affiliate? Use your invite link or{" "}
            <Link href="/forgot-password" className="font-semibold text-plum hover:underline">
              request a password setup link
            </Link>
            .
          </p>
        </div>

        {/* Collapsible Demo Accounts Helper */}
        <div className="pt-2 border-t border-neutral-100">
          <button
            type="button"
            onClick={() => setShowDemoHelp((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-semibold text-neutral-500 hover:text-charcoal cursor-pointer"
          >
            <span>Local Demo & Testing Accounts</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${showDemoHelp ? "rotate-180" : ""}`}
            />
          </button>
          {showDemoHelp && (
            <div className="mt-3 rounded-xl bg-surface border border-neutral-200 p-3 text-xs space-y-2 text-neutral-700">
              <p className="text-[11px] text-neutral-500">
                Click any demo role to prefill credentials for local evaluation:
              </p>
              {[
                {
                  label: "Admin",
                  email: "admin@foundation.wattprostudies.com",
                  pass: "Admin@NanaBene2026!",
                },
                {
                  label: "Bronze Member",
                  email: "ama.mensah@example.com",
                  pass: "Member@2026!",
                },
                {
                  label: "Approved Affiliate",
                  email: "director@accragirlstech.org",
                  pass: "Affiliate@2026!",
                },
                {
                  label: "Pending Affiliate",
                  email: "info@tamaleyouthcbo.org",
                  pass: "Pending@2026!",
                },
                {
                  label: "Beneficiary",
                  email: "kwame.boateng@example.com",
                  pass: "Learner@2026!",
                },
              ].map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setIdentifier(acc.email);
                    setPassword(acc.pass);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 hover:border-coral flex items-center justify-between cursor-pointer"
                >
                  <span className="font-bold text-charcoal">{acc.label}</span>
                  <span className="font-mono text-[11px] text-neutral-500 truncate max-w-[200px]">
                    {acc.email}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-[75vh] bg-surface py-14 px-4 flex items-center justify-center">
      <Suspense fallback={<div>Loading login form...</div>}>
        <LoginFormInner />
      </Suspense>
    </div>
  );
}
