"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; deliveryNote?: string } | null>(
    null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not process password reset request.");
        return;
      }
      setResult({ message: data.message, deliveryNote: data.deliveryNote });
    } catch {
      setError("Network error requesting password reset.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[75vh] bg-surface py-14 px-4 flex items-center justify-center">
      <div className="max-w-md w-full rounded-3xl bg-white border border-neutral-200 p-7 sm:p-9 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-plum/12 text-plum flex items-center justify-center mx-auto">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
            Forgot Your Password?
          </h1>
          <p className="text-sm text-neutral-600">
            Enter the email address associated with your account and we will prepare a
            secure one-time link to set a new password.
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

        {result ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 space-y-2">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <p>{result.message}</p>
            </div>
            {result.deliveryNote && (
              <p className="text-xs text-emerald-800 pl-7">{result.deliveryNote}</p>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="forgot-email" className="block text-sm font-semibold text-charcoal mb-1.5">
                Email Address
              </label>
              <input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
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
                  <span>Sending Reset Link...</span>
                </>
              ) : (
                <span>Send Password Reset Link</span>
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
    </div>
  );
}
