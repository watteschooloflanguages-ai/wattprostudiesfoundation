import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { memberships, messages, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { calculateMembershipPeriod } from "@/lib/domain";
import { getSiteSettings } from "@/lib/settings";
import { sendEmailNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/security";

const grantSchema = z.object({
  email: z.string().trim().email("Please enter an existing member's valid email address."),
  category: z.enum(["bronze", "affiliate", "beneficiary"]),
  fundingType: z.enum(["complimentary", "sponsored"]).default("complimentary"),
  reason: z.string().trim().min(5, "Please record a clear reason for this complimentary grant.").max(1000),
});

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.user.role !== "admin") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const parsed = grantSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please complete all fields." },
      { status: 400 }
    );
  }

  const [targetUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, parsed.data.email.toLowerCase()))
    .limit(1);

  if (!targetUser) {
    return NextResponse.json(
      { error: "No existing user account found with that email address." },
      { status: 404 }
    );
  }

  const settings = await getSiteSettings();
  const { startsAt, expiresAt } = calculateMembershipPeriod(
    settings.renewalPolicy,
    settings.commencementDate,
    new Date()
  );

  // Strictly non-revenue: feeGhs is 0.00 and NO record is added to the `payments` table!
  const [granted] = await db
    .insert(memberships)
    .values({
      userId: targetUser.id,
      category: parsed.data.category,
      fundingType: parsed.data.fundingType,
      status: "active",
      feeGhs: "0.00",
      startsAt,
      expiresAt,
      complimentaryReason: parsed.data.reason,
      grantedByAdminId: session.user.id,
    })
    .returning();

  const subject = `Complimentary / Sponsored ${parsed.data.category.toUpperCase()} Membership Granted`;
  const body = `Hello ${targetUser.fullName},\n\nNana Bene I Foundation has granted you a ${parsed.data.fundingType} ${parsed.data.category} membership (non-revenue) active from ${startsAt.toLocaleDateString(
    "en-GH"
  )} to ${expiresAt.toLocaleDateString(
    "en-GH"
  )}.\n\nReason recorded: ${parsed.data.reason}\n\nPlease note that membership, scholarship applications, and learning-platform access are separate processes.\n\nLearning today. Building tomorrow.`;

  const emailRes = await sendEmailNotification({
    userId: targetUser.id,
    to: targetUser.email,
    subject,
    text: body,
    eventType: "complimentary_membership_granted",
  });

  await db.insert(messages).values({
    threadUserId: targetUser.id,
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

  await writeAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "admin_granted_complimentary_membership",
    entityType: "membership",
    entityId: granted.id,
    details: {
      targetEmail: targetUser.email,
      category: parsed.data.category,
      fundingType: parsed.data.fundingType,
      revenueImpactGhs: 0,
      reason: parsed.data.reason,
    },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, membership: granted });
}
