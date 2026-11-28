import nodemailer, { type Transporter } from "nodemailer";
import { db } from "@/db";
import { outbox } from "@/db/schema";
import { normalizeGhPhone } from "./rules";
import { emailConfigured, loadSettings, smsKeyConfigured } from "./settings";

export type EmailStatus = "sent" | "failed" | "not_configured";
export type SmsStatus = "sent" | "failed" | "not_configured" | "no_consent" | "no_phone";

export const SMS_STATUS_LABEL: Record<string, string> = {
  sent: "SMS accepted by the SMS provider",
  failed: "SMS failed to send",
  not_configured: "SMS not sent: no SMS provider is configured",
  no_consent: "SMS not sent: member has not consented to SMS",
  no_phone: "SMS not sent: no valid phone number on file",
};

const globalForMail = globalThis as typeof globalThis & { __nbfMail?: { key: string; transport: Transporter } };

/**
 * One pooled SMTP transport, reused between messages, with short timeouts. Without timeouts a mail
 * server that stops answering would hold a registration or a Paystack webhook open for minutes.
 */
function mailTransport(): Transporter {
  const key = [process.env.SMTP_HOST, process.env.SMTP_PORT, process.env.SMTP_SECURE, process.env.SMTP_USER].join("|");
  if (globalForMail.__nbfMail?.key !== key) {
    globalForMail.__nbfMail = {
      key,
      transport: nodemailer.createTransport({
        pool: true,
        maxConnections: 2,
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT ?? 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } : undefined,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      }),
    };
  }
  return globalForMail.__nbfMail.transport;
}

async function record(channel: "email" | "sms", recipient: string, subject: string | null, body: string, status: string, error?: string) {
  try {
    await db.insert(outbox).values({ channel, recipient, subject, body, status, error: error?.slice(0, 500) });
  } catch (e) {
    console.error("[outbox] could not record message", e);
  }
}

/**
 * Sends an email over SMTP when SMTP_* is configured. The outcome is always recorded
 * honestly in the outbox. Bodies marked `sensitive` (one-time links) are never stored.
 */
export async function sendEmail(to: string, subject: string, text: string, opts: { sensitive?: boolean } = {}): Promise<EmailStatus> {
  const stored = opts.sensitive ? "[This message contained a one-time link and is not stored.]" : text;
  const body = `${text}\n\n— Nana Bene I Foundation\nLearning today. Building tomorrow.`;
  if (!emailConfigured()) {
    await record("email", to, subject, stored, "not_configured");
    return "not_configured";
  }
  try {
    await mailTransport().sendMail({ from: process.env.EMAIL_FROM ?? process.env.SMTP_USER, to, subject, text: body });
    await record("email", to, subject, stored, "sent");
    return "sent";
  } catch (e) {
    await record("email", to, subject, stored, "failed", e instanceof Error ? e.message : String(e));
    return "failed";
  }
}

/**
 * Sends an SMS through the configured gateway (Arkesel-compatible JSON API by default).
 * Callers must check consent first; this function only reports what actually happened.
 */
export async function sendSms(phone: string | null | undefined, message: string): Promise<SmsStatus> {
  const to = normalizeGhPhone(phone);
  if (!to) return "no_phone";
  const settings = await loadSettings();
  if (settings.sms_enabled !== "true" || !smsKeyConfigured() || !settings.sms_sender_id.trim()) {
    await record("sms", to, null, message, "not_configured");
    return "not_configured";
  }
  try {
    const res = await fetch(process.env.SMS_API_URL ?? "https://sms.arkesel.com/api/v2/sms/send", {
      method: "POST",
      headers: { "api-key": process.env.SMS_API_KEY ?? "", "Content-Type": "application/json" },
      body: JSON.stringify({ sender: settings.sms_sender_id.trim(), message, recipients: [to] }),
      signal: AbortSignal.timeout(15000),
    });
    const json = (await res.json().catch(() => null)) as { status?: string; message?: string } | null;
    if (!res.ok || json?.status !== "success") {
      await record("sms", to, null, message, "failed", json?.message ?? `HTTP ${res.status}`);
      return "failed";
    }
    await record("sms", to, null, message, "sent");
    return "sent";
  } catch (e) {
    await record("sms", to, null, message, "failed", e instanceof Error ? e.message : String(e));
    return "failed";
  }
}
