"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { PasswordInput } from "@/components/PasswordInput";

export function SetOrResetPasswordForm({ mode }: { mode: "reset" | "invite" }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tokenFromQuery = searchParams.get("token") || "";

  const [token, setToken] = useState(tokenFromQuery);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!token.trim()) {
      setError("Missing security token. Please open the full link from your email.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update password.");
        return;
      }
      setDone(true);
      setTimeout(() => {
        router.push(data.redirectTo || "/dashboard/member");
        router.refresh();
      }, 1200);
    } catch {
      setError("Network error updating password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-md w-full rounded-3xl bg-white border border-neutral-200 p-7 sm:p-9 shadow-sm space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-coral/12 text-coral flex items-center justify-center mx-auto">
          <KeyRound className="w-6 h-6" />
        </div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
          {mode === "invite" ? "Set Your Account Password" : "Choose a New Password"}
        </h1>
        <p className="text-sm text-neutral-600">
          {mode === "invite"
            ? "Welcome! Set your private password below to complete first-time account activation and open your Member-Dashboard."
            : "Enter a new password (minimum 8 characters). Click the eye icon to verify your typing."}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800 flex items-start gap-2.5"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
          <p>{error}</p>
        </div>
      )}

      {done ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
          <p className="font-bold text-emerald-950">Password Saved Successfully!</p>
          <p className="text-xs text-emerald-800">
            Redirecting you to your Member-Dashboard...
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {!tokenFromQuery && (
            <div>
              <label
                htmlFor="reset-token"
                className="block text-sm font-semibold text-charcoal mb-1.5"
              >
                Security Token
              </label>
              <input
                id="reset-token"
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste your one-time token"
                className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm font-mono focus:border-coral focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="new-password"
              className="block text-sm font-semibold text-charcoal mb-1.5"
            >
              New Password (min. 8 characters)
            </label>
            <PasswordInput
              id="new-password"
              value={password}
              onChange={setPassword}
              minLength={8}
              autoComplete="new-password"
              placeholder="Enter a strong password"
            />
          </div>

          <div>
            <label
              htmlFor="confirm-new-password"
              className="block text-sm font-semibold text-charcoal mb-1.5"
            >
              Confirm Password
            </label>
            <PasswordInput
              id="confirm-new-password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              minLength={8}
              autoComplete="new-password"
              placeholder="Re-enter your password"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-coral hover:bg-coral-dark disabled:opacity-60 text-white font-bold text-sm cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving Password...</span>
              </>
            ) : (
              <span>
                {mode === "invite"
                  ? "Activate Account & Sign In"
                  : "Update Password & Sign In"}
              </span>
            )}
          </button>
        </form>
      )}

      <div className="text-center text-sm">
        <Link href="/login" className="font-bold text-plum hover:text-coral">
          ← Back to Member Login
        </Link>
      </div>
    </div>
  );
}
