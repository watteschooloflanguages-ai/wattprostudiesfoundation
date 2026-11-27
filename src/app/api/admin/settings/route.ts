import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { faqItems } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { updateSiteSettings } from "@/lib/settings";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/security";

const settingsUpdateSchema = z.object({
  bronzeFeeGhs: z.number().min(0).max(100000).optional(),
  affiliateFeeGhs: z.number().min(0).max(100000).optional(),
  beneficiaryFeeGhs: z.number().min(0).max(100000).optional(),
  donationMinGhs: z.number().min(1).max(100000).optional(),
  donationMaxGhs: z.number().min(1).max(10000000).optional(),
  donationButtonText: z.string().trim().min(2).max(120).optional(),
  renewalPolicy: z.enum(["calendar_year", "rolling_year"]).optional(),
  commencementDate: z.string().trim().min(8).max(30).optional(),
  renewalReminderDays: z.number().int().min(1).max(180).optional(),
  whatsappNumber: z.string().trim().min(7).max(30).optional(),
  wattProStudiesUrl: z.string().trim().url().optional(),
  bonjourUrl: z.string().trim().url().optional(),
  wattEschoolUrl: z.string().trim().url().optional(),
  paystackMode: z.enum(["test", "live"]).optional(),
  paystackPublicKey: z.string().trim().max(200).optional(),
  smsEnabled: z.boolean().optional(),
  smsSenderId: z.string().trim().max(30).optional(),
  applicationSubscriptionOptions: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        label: z.string().trim().min(2),
        feeNote: z.string().trim(),
        needsConfirmation: z.boolean(),
      })
    )
    .optional(),
  faqUpdate: z
    .object({
      id: z.number().int().positive(),
      question: z.string().trim().min(3),
      answer: z.string().trim().min(5),
      needsConfirmation: z.boolean(),
    })
    .optional(),
});

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.user.role !== "admin") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const parsed = settingsUpdateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid settings values." },
      { status: 400 }
    );
  }

  const { faqUpdate, ...settingFields } = parsed.data;

  if (
    settingFields.donationMinGhs !== undefined &&
    settingFields.donationMaxGhs !== undefined &&
    settingFields.donationMinGhs > settingFields.donationMaxGhs
  ) {
    return NextResponse.json(
      { error: "Minimum donation amount cannot exceed maximum donation amount." },
      { status: 400 }
    );
  }

  if (faqUpdate) {
    await db
      .update(faqItems)
      .set({
        question: faqUpdate.question,
        answer: faqUpdate.answer,
        needsConfirmation: faqUpdate.needsConfirmation,
        updatedBy: session.user.id,
        updatedAt: new Date(),
      })
      .where(eq(faqItems.id, faqUpdate.id));

    await writeAuditLog({
      actorId: session.user.id,
      actorEmail: session.user.email,
      action: "admin_faq_updated",
      entityType: "faq",
      entityId: faqUpdate.id,
      details: { needsConfirmation: faqUpdate.needsConfirmation },
      ipAddress: getClientIp(req),
    });
  }

  const updatedSettings = await updateSiteSettings(settingFields, session.user.id);

  if (Object.keys(settingFields).length > 0) {
    await writeAuditLog({
      actorId: session.user.id,
      actorEmail: session.user.email,
      action: "admin_settings_updated",
      entityType: "site_settings",
      entityId: Object.keys(settingFields).join(","),
      details: { keysUpdated: Object.keys(settingFields) },
      ipAddress: getClientIp(req),
    });
  }

  return NextResponse.json({ ok: true, settings: updatedSettings });
}
