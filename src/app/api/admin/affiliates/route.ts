import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { affiliates, messages, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { sendEmailNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/security";

const reviewAffiliateSchema = z.object({
  affiliateId: z.number().int().positive(),
  approvalStatus: z.enum(["pending", "approved", "rejected"]),
  reviewNotes: z.string().trim().max(1000).optional().default(""),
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

  const parsed = reviewAffiliateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review request." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(affiliates)
    .where(eq(affiliates.id, parsed.data.affiliateId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Affiliate application not found." }, { status: 404 });
  }

  const now = new Date();
  const [updated] = await db
    .update(affiliates)
    .set({
      approvalStatus: parsed.data.approvalStatus,
      reviewNotes: parsed.data.reviewNotes || null,
      reviewedBy: session.user.id,
      reviewedAt: now,
      updatedAt: now,
    })
    .where(eq(affiliates.id, existing.id))
    .returning();

  const [owner] = await db
    .select()
    .from(users)
    .where(eq(users.id, existing.userId))
    .limit(1);

  if (owner) {
    const subject =
      parsed.data.approvalStatus === "approved"
        ? `Affiliate Application Approved — ${existing.organisationName}`
        : `Affiliate Application Update — ${existing.organisationName}`;

    const body =
      parsed.data.approvalStatus === "approved"
        ? `Congratulations! Your Affiliate Membership application for ${existing.organisationName} has been approved by Nana Bene I Foundation. Please complete your annual Affiliate membership fee from your Affiliate-Dashboard to activate your membership and unlock beneficiary enrolment.`
        : parsed.data.approvalStatus === "rejected"
          ? `Thank you for applying for Affiliate Membership for ${existing.organisationName}. After review, your application was not approved at this time.${
              parsed.data.reviewNotes ? ` Note: ${parsed.data.reviewNotes}` : ""
            }`
          : `Your Affiliate application status for ${existing.organisationName} has been set to pending review.`;

    const emailRes = await sendEmailNotification({
      userId: owner.id,
      to: owner.email,
      subject,
      text: body,
      eventType: `affiliate_${parsed.data.approvalStatus}`,
    });

    await db.insert(messages).values({
      threadUserId: owner.id,
      senderId: session.user.id,
      senderRole: "admin",
      subject,
      body,
      isReadByMember: false,
      isReadByAdmin: true,
      smsRequested: false,
      smsStatus: "not_requested",
      emailStatus: emailRes.status,
    });
  }

  await writeAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: `admin_affiliate_${parsed.data.approvalStatus}`,
    entityType: "affiliate",
    entityId: existing.id,
    details: {
      organisationName: existing.organisationName,
      previousStatus: existing.approvalStatus,
      newStatus: parsed.data.approvalStatus,
      reviewNotes: parsed.data.reviewNotes,
    },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, affiliate: updated });
}
