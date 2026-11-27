import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { scholarshipApplications } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { sendEmailNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/security";

const reviewAppSchema = z.object({
  applicationId: z.number().int().positive(),
  reviewStatus: z.enum(["pending", "reviewing", "accepted", "rejected"]),
  adminNotes: z.string().trim().max(2000).optional().default(""),
  notifyApplicant: z.boolean().optional().default(false),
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

  const parsed = reviewAppSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid application review update." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(scholarshipApplications)
    .where(eq(scholarshipApplications.id, parsed.data.applicationId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Application not found." }, { status: 404 });
  }

  const now = new Date();
  const [updated] = await db
    .update(scholarshipApplications)
    .set({
      reviewStatus: parsed.data.reviewStatus,
      adminNotes: parsed.data.adminNotes || null,
      reviewedBy: session.user.id,
      reviewedAt: now,
      updatedAt: now,
    })
    .where(eq(scholarshipApplications.id, existing.id))
    .returning();

  if (parsed.data.notifyApplicant) {
    await sendEmailNotification({
      userId: existing.userId,
      to: existing.email,
      subject: `Application Status Update (${existing.reference})`,
      text: `Hello ${existing.fullName},\n\nYour scholarship/training application (${existing.reference}) status is now: ${parsed.data.reviewStatus.toUpperCase()}.\n\nThe Foundation team will contact you with any further steps.\n\nLearning today. Building tomorrow.\nNana Bene I Foundation`,
      eventType: "scholarship_application_status_updated",
    });
  }

  await writeAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "admin_application_reviewed",
    entityType: "scholarship_application",
    entityId: existing.reference,
    details: {
      previousStatus: existing.reviewStatus,
      newStatus: parsed.data.reviewStatus,
      hasNotes: Boolean(parsed.data.adminNotes),
    },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, application: updated });
}
