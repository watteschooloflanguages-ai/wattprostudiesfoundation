import { verifyPaystackSignature } from "@/lib/rules";
import { finalizeByReference } from "@/lib/services";

export const dynamic = "force-dynamic";

/**
 * Paystack webhook. The raw body must carry a valid HMAC-SHA512 signature made with the
 * secret key; anything else is rejected. Amount and currency are re-checked before a
 * membership or donation is marked as paid, and processing is idempotent.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyPaystackSignature(raw, req.headers.get("x-paystack-signature"), process.env.PAYSTACK_SECRET_KEY)) {
    return new Response("Invalid signature", { status: 401 });
  }
  let event: { event?: string; data?: { reference?: unknown; amount?: unknown; currency?: unknown; id?: unknown } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  const data = event.data;
  if (event.event === "charge.success" && data && typeof data.reference === "string") {
    await finalizeByReference(data.reference, {
      outcome: "success",
      amountPesewas: typeof data.amount === "number" ? data.amount : undefined,
      currency: typeof data.currency === "string" ? data.currency : undefined,
      providerRef: data.id !== undefined ? String(data.id) : undefined,
      via: "webhook",
    });
  }
  return Response.json({ received: true });
}
