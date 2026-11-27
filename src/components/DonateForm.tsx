"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Heart, Loader2, ShieldCheck } from "lucide-react";
import { formatGhs } from "@/lib/domain";

const PRESET_AMOUNTS = [50, 100, 250, 500, 1000];

export function DonateForm({
  minGhs,
  maxGhs,
  buttonText,
  campaignSlug = "general",
}: {
  minGhs: number;
  maxGhs: number;
  buttonText: string;
  campaignSlug?: string;
}) {
  const router = useRouter();
  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [amountStr, setAmountStr] = useState("100");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const amountGhs = Number(amountStr);
    if (!Number.isFinite(amountGhs) || amountGhs < minGhs || amountGhs > maxGhs) {
      setError(
        `Please enter a donation amount between ${formatGhs(minGhs)} and ${formatGhs(maxGhs)}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/donations/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          donorName,
          donorEmail,
          amountGhs,
          campaignSlug,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not initialize secure donation checkout.");
        return;
      }

      if (data.authorizationUrl && data.authorizationUrl.startsWith("http")) {
        window.location.href = data.authorizationUrl;
      } else {
        router.push(data.authorizationUrl);
      }
    } catch {
      setError("Network error while connecting to Paystack checkout. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-start gap-2.5"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
          <p>{error}</p>
        </div>
      )}

      {/* Preset GHS Pills */}
      <div className="space-y-2">
        <span className="block text-sm font-semibold text-charcoal">
          Quick Select Amount (GHS)
        </span>
        <div className="flex flex-wrap gap-2">
          {PRESET_AMOUNTS.filter((amt) => amt >= minGhs && amt <= maxGhs).map((amt) => {
            const active = Number(amountStr) === amt;
            return (
              <button
                key={amt}
                type="button"
                onClick={() => setAmountStr(String(amt))}
                className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                  active
                    ? "bg-coral border-coral text-white"
                    : "bg-surface border-neutral-200 text-charcoal hover:border-coral"
                }`}
              >
                GHS {amt.toLocaleString("en-GH")}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label htmlFor="donate-amount" className="block text-sm font-semibold text-charcoal mb-1.5">
          Donation Amount (GHS) <span className="text-coral">*</span>
        </label>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-neutral-500">
            GHS
          </span>
          <input
            id="donate-amount"
            type="number"
            step="0.01"
            min={minGhs}
            max={maxGhs}
            required
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            className="w-full rounded-xl border border-neutral-300 pl-14 pr-4 py-3 text-base font-bold text-charcoal focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
          />
        </div>
        <p className="mt-1.5 text-xs text-neutral-500">
          Minimum {formatGhs(minGhs)} · Maximum {formatGhs(maxGhs)} (Ghana Cedis)
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="donate-name" className="block text-sm font-semibold text-charcoal mb-1.5">
            Your Name <span className="text-neutral-400 font-normal">(optional)</span>
          </label>
          <input
            id="donate-name"
            type="text"
            value={donorName}
            onChange={(e) => setDonorName(e.target.value)}
            placeholder="Leave blank to give anonymously"
            className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="donate-email" className="block text-sm font-semibold text-charcoal mb-1.5">
            Email Address (for receipt) <span className="text-coral">*</span>
          </label>
          <input
            id="donate-email"
            type="email"
            required
            value={donorEmail}
            onChange={(e) => setDonorEmail(e.target.value)}
            placeholder="supporter@example.com"
            className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label htmlFor="donate-note" className="block text-sm font-semibold text-charcoal mb-1.5">
          Encouragement Note <span className="text-neutral-400 font-normal">(optional)</span>
        </label>
        <textarea
          id="donate-note"
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Optional note for the Foundation team"
          className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-coral hover:bg-coral-dark disabled:opacity-60 text-white font-bold text-base shadow-md transition-colors cursor-pointer"
      >
        {submitting ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Preparing Paystack Checkout...</span>
          </>
        ) : (
          <>
            <Heart className="w-5 h-5" />
            <span>{buttonText}</span>
          </>
        )}
      </button>

      <p className="flex items-center justify-center gap-2 text-xs text-neutral-500 text-center">
        <ShieldCheck className="w-4 h-4 text-plum shrink-0" />
        <span>
          Secured in GHS via Paystack with server-side verification & signed webhooks.
        </span>
      </p>
    </form>
  );
}
