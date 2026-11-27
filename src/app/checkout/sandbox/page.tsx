"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { formatGhs } from "@/lib/domain";

function SandboxCheckoutInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const reference = searchParams.get("reference") || "";

  const [tx, setTx] = useState<{
    kind: string;
    reference: string;
    amountGhs: string;
    status: string;
    purpose: string;
  } | null>(null);
  const [loading, setLoading] = useState(Boolean(reference));
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!reference) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/payments/status?reference=${encodeURIComponent(reference)}`
        );
        const data = res.ok ? await res.json() : null;
        if (cancelled) return;
        if (data?.found) setTx(data);
        else setError("Transaction reference not found.");
      } catch {
        if (!cancelled) setError("Could not load transaction details.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reference]);

  async function triggerOutcome(outcome: "success" | "failed") {
    setProcessing(true);
    setError(null);
    try {
      const res = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, sandboxOutcome: outcome }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Verification failed.");
        return;
      }
      router.push(`/checkout/verify?reference=${encodeURIComponent(reference)}`);
      router.refresh();
    } catch {
      setError("Network error completing test verification.");
    } finally {
      setProcessing(false);
    }
  }

  if (loading) {
    return (
      <div className="py-20 text-center text-neutral-600 flex flex-col items-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-coral" />
        <p>Loading Paystack checkout session...</p>
      </div>
    );
  }

  if (!tx) {
    return (
      <div className="max-w-lg mx-auto py-16 px-4 text-center space-y-4">
        <XCircle className="w-12 h-12 text-red-500 mx-auto" />
        <h1 className="font-heading text-2xl font-bold text-charcoal">
          Checkout Session Not Found
        </h1>
        <p className="text-sm text-neutral-600">{error || "Invalid payment reference."}</p>
        <Link
          href="/"
          className="inline-block px-5 py-2.5 rounded-xl bg-charcoal text-white text-sm font-bold"
        >
          Return Home
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-14">
      <div className="rounded-3xl bg-white border border-neutral-200 shadow-md overflow-hidden">
        <div className="bg-charcoal text-white p-6 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-gold font-bold">
              Paystack Local Test Checkout
            </p>
            <h1 className="font-heading text-xl font-bold mt-1">
              Nana Bene I Foundation
            </h1>
          </div>
          <CreditCard className="w-8 h-8 text-gold" />
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-950 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              <strong>Test Mode Active:</strong> Live <code>PAYSTACK_SECRET_KEY</code> is
              not set in environment variables. Use the controls below to test real
              server-side verification, membership activation, separate donation
              recording, and failure handling.
            </span>
          </div>

          <dl className="divide-y divide-neutral-100 text-sm">
            <div className="py-3 flex justify-between">
              <dt className="text-neutral-500">Reference</dt>
              <dd className="font-mono font-bold text-charcoal">{tx.reference}</dd>
            </div>
            <div className="py-3 flex justify-between">
              <dt className="text-neutral-500">Category</dt>
              <dd className="font-semibold text-charcoal capitalize">
                {tx.purpose.replaceAll("_", " ")}
              </dd>
            </div>
            <div className="py-3 flex justify-between">
              <dt className="text-neutral-500">Amount Due</dt>
              <dd className="font-heading text-xl font-bold text-coral">
                {formatGhs(tx.amountGhs)}
              </dd>
            </div>
            <div className="py-3 flex justify-between">
              <dt className="text-neutral-500">Current Server Status</dt>
              <dd className="font-bold uppercase text-amber-700">{tx.status}</dd>
            </div>
          </dl>

          {error && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 rounded-xl p-3">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => triggerOutcome("success")}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer"
            >
              {processing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>Simulate Successful Payment</span>
            </button>

            <button
              type="button"
              disabled={processing}
              onClick={() => triggerOutcome("failed")}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
              <span>Simulate Failed Payment</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SandboxCheckoutPage() {
  return (
    <div className="min-h-[70vh] bg-surface">
      <Suspense fallback={<div className="py-20 text-center">Loading checkout...</div>}>
        <SandboxCheckoutInner />
      </Suspense>
    </div>
  );
}
