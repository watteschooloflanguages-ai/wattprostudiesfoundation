import nodemailer from "nodemailer";
import { db } from "@/db";
import { notificationLogs } from "@/db/schema";
import { getSiteSettings } from "./settings";
import { redactSensitiveTokens } from "./security";

export interface NotificationResult {
  status: "sent" | "skipped_no_consent" | "not_configured" | "failed";
  detail: string;
}

function isSmtpConfigured(): boolean {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  return Boolean(
    host &&
      user &&
      pass &&
      !host.includes("example.com") &&
      !user.includes("replace_with")
  );
}

export async function sendEmailNotification(params: {
  userId?: number | null;
  to: string;
  subject: string;
  text: string;
  html?: string;
  eventType: string;
}): Promise<NotificationResult> {
  let result: NotificationResult;

  if (!isSmtpConfigured()) {
    result = {
      status: "not_configured",
      detail:
        "SMTP credentials are not configured in environment variables; confirmation recorded in notification log.",
    };
  } else {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      const info = await transporter.sendMail({
        from:
          process.env.SMTP_FROM ||
          "Nana Bene I Foundation <foundation@wattprostudies.com>",
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html,
      });

      result = {
        status: "sent",
        detail: `Delivered via SMTP (messageId: ${info.messageId})`,
      };
    } catch (err) {
      result = {
        status: "failed",
        detail: err instanceof Error ? err.message : "SMTP delivery failed",
      };
    }
  }

  try {
    await db.insert(notificationLogs).values({
      userId: params.userId ?? null,
      channel: "email",
      recipient: params.to,
      eventType: params.eventType,
      subject: params.subject,
      bodyPreview: redactSensitiveTokens(params.text).slice(0, 500),
      status: result.status,
      providerDetail: result.detail,
    });
  } catch (err) {
    console.error("[notifications] Failed to log email:", err);
  }

  return result;
}

export async function sendSmsNotification(params: {
  userId?: number | null;
  phone: string | null | undefined;
  message: string;
  eventType: string;
  hasSmsConsent: boolean;
}): Promise<NotificationResult> {
  let result: NotificationResult;

  if (!params.hasSmsConsent) {
    result = {
      status: "skipped_no_consent",
      detail: "Member has not opted in to optional SMS copies.",
    };
  } else if (!params.phone || params.phone.trim().length < 7) {
    result = {
      status: "failed",
      detail: "No valid phone number on file for SMS delivery.",
    };
  } else {
    const settings = await getSiteSettings();
    const providerUrl = process.env.SMS_PROVIDER_URL;
    const apiKey = process.env.SMS_API_KEY;
    const senderId = process.env.SMS_SENDER_ID || settings.smsSenderId || "NanaBeneIT";

    if (!settings.smsEnabled || !providerUrl || !apiKey) {
      result = {
        status: "not_configured",
        detail:
          "SMS gateway is not enabled or configured in environment variables; SMS copy was not sent externally.",
      };
    } else {
      try {
        const res = await fetch(providerUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
            "api-key": apiKey,
          },
          body: JSON.stringify({
            sender: senderId,
            recipient: params.phone.trim(),
            message: params.message.slice(0, 480),
          }),
        });
        if (res.ok) {
          result = {
            status: "sent",
            detail: `Accepted by SMS provider (HTTP ${res.status}).`,
          };
        } else {
          const text = await res.text().catch(() => "");
          result = {
            status: "failed",
            detail: `SMS provider returned HTTP ${res.status}: ${text.slice(0, 200)}`,
          };
        }
      } catch (err) {
        result = {
          status: "failed",
          detail: err instanceof Error ? err.message : "SMS network request failed",
        };
      }
    }
  }

  try {
    await db.insert(notificationLogs).values({
      userId: params.userId ?? null,
      channel: "sms",
      recipient: params.phone || "none",
      eventType: params.eventType,
      subject: null,
      bodyPreview: params.message.slice(0, 320),
      status: result.status,
      providerDetail: result.detail,
    });
  } catch (err) {
    console.error("[notifications] Failed to log SMS:", err);
  }

  return result;
}
