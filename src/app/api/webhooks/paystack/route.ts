import { NextResponse } from "next/server";
import { verifyPaystackWebhookSignature } from "@/lib/paystack";
import { settlePaymentByReference } from "@/lib/payment-fulfillment";

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-paystack-signature");

  if (!verifyPaystackWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid Paystack webhook signature." }, { status: 401 });
  }

  let event: {
    event?: string;
    data?: {
      reference?: string;
      amount?: number;
      currency?: string;
      status?: string;
      id?: number;
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload." }, { status: 400 });
  }

  const reference = event.data?.reference;
  if (!reference) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  if (event.event === "charge.success") {
    const amountGhs =
      typeof event.data?.amount === "number"
        ? Number((event.data.amount / 100).toFixed(2))
        : undefined;

    await settlePaymentByReference({
      reference,
      outcome: "verified",
      verifiedAmountGhs: amountGhs,
      providerReference: String(event.data?.id ?? reference),
      providerStatus: event.data?.status || "success",
      providerPayload: event.data as Record<string, unknown>,
      verifiedVia: "webhook",
    });
  } else if (event.event === "charge.failed") {
    await settlePaymentByReference({
      reference,
      outcome: "failed",
      providerReference: String(event.data?.id ?? reference),
      providerStatus: event.data?.status || "failed",
      providerPayload: event.data as Record<string, unknown>,
      verifiedVia: "webhook",
    });
  }

  return NextResponse.json({ ok: true });
}
