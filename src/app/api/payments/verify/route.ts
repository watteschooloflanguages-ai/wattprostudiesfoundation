import { NextResponse } from "next/server";
import { z } from "zod";
import {
  isPaystackLiveOrTestConfigured,
  verifyPaystackTransactionServerSide,
} from "@/lib/paystack";
import { settlePaymentByReference } from "@/lib/payment-fulfillment";
import { verifyRequestOrigin } from "@/lib/security";
import { db } from "@/db";
import { donations, payments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSiteSettings } from "@/lib/settings";

const verifySchema = z.object({
  reference: z.string().trim().min(5),
  sandboxOutcome: z.enum(["success", "failed"]).optional(),
});

export async function POST(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid payment reference is required." }, { status: 400 });
  }

  const { reference, sandboxOutcome } = parsed.data;

  // Live or Test Paystack API verification (NEVER trusts browser return status alone!)
  if (isPaystackLiveOrTestConfigured()) {
    const verification = await verifyPaystackTransactionServerSide(reference);
    const settled = await settlePaymentByReference({
      reference,
      outcome: verification.status,
      verifiedAmountGhs: verification.amountGhs,
      providerReference: verification.providerReference,
      providerStatus: verification.providerStatus,
      providerPayload: verification.rawPayload,
      verifiedVia: "verify_api",
    });

    if (settled.kind === "not_found") {
      return NextResponse.json({ error: "Transaction reference not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, ...settled });
  }

  // Transparent local sandbox verification when PAYSTACK_SECRET_KEY is not configured
  if (!sandboxOutcome) {
    // Check existing server state without mutating based on browser redirect alone
    const [pay] = await db
      .select()
      .from(payments)
      .where(eq(payments.reference, reference))
      .limit(1);
    if (pay) {
      return NextResponse.json({
        ok: true,
        kind: "membership_payment",
        status: pay.status,
        reference: pay.reference,
        amountGhs: pay.amountGhs,
        purpose: pay.purpose,
      });
    }
    const [don] = await db
      .select()
      .from(donations)
      .where(eq(donations.reference, reference))
      .limit(1);
    if (don) {
      return NextResponse.json({
        ok: true,
        kind: "donation",
        status: don.status,
        reference: don.reference,
        amountGhs: don.amountGhs,
        purpose: "donation",
      });
    }
    return NextResponse.json({ error: "Transaction reference not found." }, { status: 404 });
  }

  const settings = await getSiteSettings();
  if (settings.paystackMode === "live") {
    return NextResponse.json(
      {
        error:
          "Live Paystack mode is enabled but PAYSTACK_SECRET_KEY is not configured on the server. Sandbox settlement is disabled in live mode.",
      },
      { status: 503 }
    );
  }

  const outcome = sandboxOutcome === "success" ? "verified" : "failed";
  const settled = await settlePaymentByReference({
    reference,
    outcome,
    providerReference: `SANDBOX-${reference}`,
    providerStatus: sandboxOutcome === "success" ? "success" : "declined",
    providerPayload: { sandbox: true, simulatedOutcome: sandboxOutcome },
    verifiedVia: "sandbox_test",
  });

  if (settled.kind === "not_found") {
    return NextResponse.json({ error: "Transaction reference not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, ...settled });
}
