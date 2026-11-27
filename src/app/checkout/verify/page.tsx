"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { formatGhs } from "@/lib/domain";

function VerifyCheckoutInner() {
  const searchParams = useSearchParams();
  const reference = searchParams.get("reference") || searchParams.get("trxref") || "";

  const [state, setState] = useState<{
    loading: boolean;
    status: "pending" | "verified" | "failed" | "not_found";
    kind?: string;
    amountGhs?: string;
    purpose?: string;
    error?: string;
  }>({
    loading: Boolean(reference),
    status: reference ? "pending" : "not_found",
    error: reference ? undefined : "Missing payment reference.",
  });

  async function verifyReference(refCode: string) {
    try {
      const res = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: refCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          loading: false,
          status: "not_found" as const,
          error: data.error || "Could not verify payment.",
        };
      }
      return {
        loading: false,
        status: data.status as "pending" | "verified" | "failed" | "not_found",
        kind: data.kind as string | undefined,
        amountGhs: data.amountGhs as string | undefined,
        purpose: data.purpose as string | undefined,
      };
    } catch {
      return {
        loading: false,
        status: "pending" as const,
        error: "Temporary error checking server payment status.",
      };
    }
  }

  async function runServerVerify() {
    if (!reference) return;
    setState((prev) => ({ ...prev, loading: true }));
    const nextState = await verifyReference(reference);
    setState(nextState);
  }

  useEffect(() => {
    if (!reference) return;
    let cancelled = false;
    verifyReference(reference).then((nextState) => {
      if (!cancelled) setState(nextState);
    });
    return () => {
      cancelled = true;
    };
  }, [reference]);

  if (state.loading) {
    return (
      <div className="max-w-lg mx-auto py-20 px-4 text-center space-y-4">
        <Loader2 className="w-10 h-10 animate-spin text-coral mx-auto" />
        <h1 className="font-heading text-2xl font-bold text-charcoal">
          Verifying Payment with Server...
        </h1>
        <p className="text-sm text-neutral-600">
          We never rely on browser return alone — confirming transaction{" "}
          <span className="font-mono">{reference}</span> server-side.
        </p>
      </div>
    );
  }

  const isDonation = state.kind === "donation";

  return (
    <div className="max-w-xl mx-auto py-14 px-4">
      <div className="rounded-3xl bg-white border border-neutral-200 p-8 shadow-sm text-center space-y-5">
        {state.status === "verified" && (
          <>
            <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
            <h1 className="font-heading text-3xl font-bold text-charcoal">
              {isDonation ? "Thank You for Your Donation!" : "Payment Verified!"}
            </h1>
            <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
              {isDonation
                ? `Your voluntary donation of ${formatGhs(
                    state.amountGhs || 0
                  )} has been verified and recorded separately from membership revenue. Thank you for helping widen access to IT education in Ghana.`
                : `Your payment of ${formatGhs(
                    state.amountGhs || 0
                  )} has been verified server-side and your membership status has been updated.`}
            </p>
          </>
        )}

        {state.status === "pending" && (
          <>
            <Clock className="w-14 h-14 text-amber-500 mx-auto" />
            <h1 className="font-heading text-3xl font-bold text-charcoal">
              Payment Pending Confirmation
            </h1>
            <p className="text-sm sm:text-base text-neutral-700">
              Your transaction is still awaiting final verification from Paystack. If you
              just completed payment, click refresh below.
            </p>
            <button
              type="button"
              onClick={runServerVerify}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-charcoal text-white text-sm font-bold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Re-check Status</span>
            </button>
          </>
        )}

        {(state.status === "failed" || state.status === "not_found") && (
          <>
            <XCircle className="w-14 h-14 text-red-600 mx-auto" />
            <h1 className="font-heading text-3xl font-bold text-charcoal">
              Payment Not Completed
            </h1>
            <p className="text-sm sm:text-base text-neutral-700">
              {state.error ||
                "This payment was declined or could not be verified. No membership activation was applied. You may safely try again."}
            </p>
          </>
        )}

        <div className="rounded-xl bg-surface border border-neutral-200 p-4 text-xs sm:text-sm text-left space-y-1.5">
          <p>
            <span className="text-neutral-500">Reference:</span>{" "}
            <strong className="font-mono text-charcoal">{reference}</strong>
          </p>
          {state.amountGhs && (
            <p>
              <span className="text-neutral-500">Amount:</span>{" "}
              <strong className="text-charcoal">{formatGhs(state.amountGhs)}</strong>
            </p>
          )}
          <p>
            <span className="text-neutral-500">Verified Status:</span>{" "}
            <strong className="uppercase text-charcoal">{state.status}</strong>
          </p>
        </div>

        <div className="pt-2 flex flex-wrap justify-center gap-3">
          {isDonation ? (
            <>
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm"
              >
                <span>Return to Homepage</span>
              </Link>
              {state.status !== "verified" && (
                <Link
                  href="/donate"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-neutral-300 text-charcoal font-semibold text-sm"
                >
                  Try Donation Again
                </Link>
              )}
            </>
          ) : (
            <Link
              href="/dashboard/member"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm"
            >
              <span>Go to Member-Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VerifyCheckoutPage() {
  return (
    <div className="min-h-[70vh] bg-surface">
      <Suspense fallback={<div className="py-20 text-center">Verifying...</div>}>
        <VerifyCheckoutInner />
      </Suspense>
    </div>
  );
}
