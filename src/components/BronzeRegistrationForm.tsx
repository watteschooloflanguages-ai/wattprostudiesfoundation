"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, CheckCircle2, CreditCard, Loader2 } from "lucide-react";
import { PasswordInput } from "./PasswordInput";
import { formatGhs } from "@/lib/domain";

export function BronzeRegistrationForm({
  bronzeFeeGhs,
  isSignedIn,
}: {
  bronzeFeeGhs: number;
  isSignedIn: boolean;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [smsConsent, setSmsConsent] = useState(false);
  const [acknowledge, setAcknowledge] = useState(false);
  const [payNow, setPayNow] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailExists, setEmailExists] = useState(false);

  if (isSignedIn) {
    return (
      <div className="rounded-2xl bg-surface border border-neutral-200 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="font-heading text-lg font-bold text-charcoal">
              You are already signed in
            </h3>
            <p className="text-sm text-neutral-700">
              Manage your Bronze membership, pay pending fees, or renew online directly
              from your Member-Dashboard without creating a duplicate account.
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/member"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm transition-colors"
        >
          <span>Open Member-Dashboard</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setEmailExists(false);

    if (password !== confirmPassword) {
      setError("Passwords do not match. Please verify both password fields.");
      return;
    }
    if (!acknowledge) {
      setError(
        "Please confirm you understand membership does not guarantee a scholarship or training place."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register/bronze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          password,
          smsConsent,
          acknowledgeNoGuarantee: acknowledge,
          payNow,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "EMAIL_EXISTS") setEmailExists(true);
        setError(data.error || "Could not complete registration.");
        return;
      }

      if (data.checkoutUrl && data.checkoutUrl.startsWith("http")) {
        window.location.href = data.checkoutUrl;
      } else {
        router.push(data.checkoutUrl || "/dashboard/member");
        router.refresh();
      }
    } catch {
      setError("Network error while creating your account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 space-y-2"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
            <p>{error}</p>
          </div>
          {emailExists && (
            <div className="flex flex-wrap gap-3 pl-7 pt-1">
              <Link
                href="/login"
                className="font-bold underline text-coral-dark hover:text-charcoal"
              >
                Sign in to existing account
              </Link>
              <Link
                href="/forgot-password"
                className="font-bold underline text-plum hover:text-charcoal"
              >
                Reset password
              </Link>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label htmlFor="bronze-name" className="block text-sm font-semibold text-charcoal mb-1.5">
            Full Name <span className="text-coral">*</span>
          </label>
          <input
            id="bronze-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Akua Mensah"
            className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm text-charcoal focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="bronze-email" className="block text-sm font-semibold text-charcoal mb-1.5">
            Email Address <span className="text-coral">*</span>
          </label>
          <input
            id="bronze-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm text-charcoal focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="bronze-phone" className="block text-sm font-semibold text-charcoal mb-1.5">
            Phone Number (Ghana / International) <span className="text-coral">*</span>
          </label>
          <input
            id="bronze-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 024 000 0000"
            className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm text-charcoal focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="bronze-password" className="block text-sm font-semibold text-charcoal mb-1.5">
            Password (min. 8 characters) <span className="text-coral">*</span>
          </label>
          <PasswordInput
            id="bronze-password"
            value={password}
            onChange={setPassword}
            minLength={8}
            autoComplete="new-password"
            placeholder="Create a strong password"
          />
        </div>

        <div>
          <label
            htmlFor="bronze-confirm-password"
            className="block text-sm font-semibold text-charcoal mb-1.5"
          >
            Confirm Password <span className="text-coral">*</span>
          </label>
          <PasswordInput
            id="bronze-confirm-password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            minLength={8}
            autoComplete="new-password"
            placeholder="Re-enter your password"
          />
        </div>
      </div>

      <div className="space-y-3 rounded-xl bg-surface border border-neutral-200 p-4 text-sm">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={smsConsent}
            onChange={(e) => setSmsConsent(e.target.checked)}
            className="mt-1 rounded border-neutral-300 text-coral focus:ring-coral"
          />
          <span className="text-neutral-700">
            <strong>Optional SMS notifications:</strong> I consent to receive SMS copies
            of important Foundation account, payment, and renewal notices at my phone
            number above (you can change this any time in Member-Dashboard).
          </span>
        </label>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={payNow}
            onChange={(e) => setPayNow(e.target.checked)}
            className="mt-1 rounded border-neutral-300 text-coral focus:ring-coral"
          />
          <span className="text-neutral-700">
            Proceed directly to Paystack checkout ({formatGhs(bronzeFeeGhs)}) immediately
            after creating my account. (Uncheck to create your account first and pay later
            inside Member-Dashboard.)
          </span>
        </label>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            required
            checked={acknowledge}
            onChange={(e) => setAcknowledge(e.target.checked)}
            className="mt-1 rounded border-neutral-300 text-coral focus:ring-coral"
          />
          <span className="text-neutral-700">
            I understand that Bronze membership, scholarship applications, and
            learning-platform access are separate processes, and that paying for
            membership does not guarantee a scholarship or training place.{" "}
            <span className="text-coral">*</span>
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-coral hover:bg-coral-dark disabled:opacity-60 text-white font-bold text-sm sm:text-base shadow-sm transition-colors cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Creating account...</span>
            </>
          ) : (
            <>
              <CreditCard className="w-4 h-4" />
              <span>
                {payNow
                  ? `Register for Bronze & Pay ${formatGhs(bronzeFeeGhs)}`
                  : "Register for Bronze Account"}
              </span>
            </>
          )}
        </button>

        <Link
          href="/login"
          className="text-sm font-semibold text-plum hover:text-coral transition-colors"
        >
          Already registered? Member login →
        </Link>
      </div>
    </form>
  );
}
