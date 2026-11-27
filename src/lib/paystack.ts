import crypto from "crypto";
import { constantTimeEqual } from "./security";

export interface PaystackInitParams {
  email: string;
  amountGhs: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}

export interface PaystackInitResult {
  mode: "paystack" | "sandbox";
  authorizationUrl: string;
  accessCode?: string;
  reference: string;
}

export interface PaystackVerifyResult {
  verified: boolean;
  status: "verified" | "failed" | "pending";
  amountGhs: number;
  providerReference: string;
  providerStatus: string;
  rawPayload: Record<string, unknown>;
}

export function isPaystackLiveOrTestConfigured(): boolean {
  const secret = process.env.PAYSTACK_SECRET_KEY || "";
  return (
    (secret.startsWith("sk_test_") || secret.startsWith("sk_live_")) &&
    !secret.includes("replace_with")
  );
}

export function generatePaymentReference(prefix: "MEM" | "DON" | "BEN"): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `NBIF-${prefix}-${stamp}-${rand}`;
}

export async function initializePaystackTransaction(
  params: PaystackInitParams
): Promise<PaystackInitResult> {
  const amountPesewas = Math.round(params.amountGhs * 100);

  if (isPaystackLiveOrTestConfigured()) {
    const secret = process.env.PAYSTACK_SECRET_KEY!;
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: params.email,
        amount: amountPesewas,
        currency: "GHS",
        reference: params.reference,
        callback_url: params.callbackUrl,
        metadata: params.metadata ?? {},
      }),
    });

    const data = (await response.json()) as {
      status: boolean;
      message?: string;
      data?: { authorization_url: string; access_code: string; reference: string };
    };

    if (!response.ok || !data.status || !data.data?.authorization_url) {
      throw new Error(data.message || "Paystack transaction initialization failed.");
    }

    return {
      mode: "paystack",
      authorizationUrl: data.data.authorization_url,
      accessCode: data.data.access_code,
      reference: data.data.reference,
    };
  }

  // Transparent local Paystack test checkout simulator when PAYSTACK_SECRET_KEY is not configured.
  // Payments still go through full server-side verification & signed webhook mechanics.
  return {
    mode: "sandbox",
    authorizationUrl: `/checkout/sandbox?reference=${encodeURIComponent(params.reference)}`,
    reference: params.reference,
  };
}

export async function verifyPaystackTransactionServerSide(
  reference: string
): Promise<PaystackVerifyResult> {
  if (!isPaystackLiveOrTestConfigured()) {
    throw new Error("Paystack API key is not configured for remote verification.");
  }

  const secret = process.env.PAYSTACK_SECRET_KEY!;
  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${secret}`,
      },
    }
  );

  const payload = (await response.json()) as {
    status: boolean;
    message?: string;
    data?: {
      status: string;
      amount: number;
      currency: string;
      reference: string;
      id?: number;
    };
  };

  if (!response.ok || !payload.status || !payload.data) {
    return {
      verified: false,
      status: "failed",
      amountGhs: 0,
      providerReference: reference,
      providerStatus: payload.message || "verification_error",
      rawPayload: payload as unknown as Record<string, unknown>,
    };
  }

  const txStatus = payload.data.status;
  const amountGhs = Number((payload.data.amount / 100).toFixed(2));
  const verified = txStatus === "success" && payload.data.currency === "GHS";

  return {
    verified,
    status: verified ? "verified" : txStatus === "abandoned" || txStatus === "pending" ? "pending" : "failed",
    amountGhs,
    providerReference: String(payload.data.id ?? payload.data.reference),
    providerStatus: txStatus,
    rawPayload: payload.data as unknown as Record<string, unknown>,
  };
}

export function verifyPaystackWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  if (!signatureHeader) return false;
  const secret =
    process.env.PAYSTACK_WEBHOOK_SECRET ||
    process.env.PAYSTACK_SECRET_KEY ||
    process.env.SESSION_SECRET ||
    "local-sandbox-webhook-secret";
  const expected = crypto.createHmac("sha512", secret).update(rawBody).digest("hex");
  return constantTimeEqual(expected, signatureHeader);
}

export function signLocalSandboxWebhook(rawBody: string): string {
  const secret =
    process.env.PAYSTACK_WEBHOOK_SECRET ||
    process.env.PAYSTACK_SECRET_KEY ||
    process.env.SESSION_SECRET ||
    "local-sandbox-webhook-secret";
  return crypto.createHmac("sha512", secret).update(rawBody).digest("hex");
}
