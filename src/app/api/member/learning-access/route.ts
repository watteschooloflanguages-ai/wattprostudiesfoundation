import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { learningPlatformAccess, memberships } from "@/db/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { isMembershipCurrentlyActive } from "@/lib/domain";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/security";
import { sendEmailNotification } from "@/lib/notifications";

const requestSchema = z.object({
  platformKey: z.enum(["bonjour", "watt_eschool"]),
  selectedCourses: z.string().trim().min(2, "Please describe the courses or topics you wish to study.").max(1000),
  externalAccountEmail: z.string().trim().email("Please enter a valid email for the learning platform.").max(255),
});

const studyLogSchema = z.object({
  platformKey: z.enum(["bonjour", "watt_eschool"]),
});

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid platform request." },
      { status: 400 }
    );
  }

  const [latestMembership] = await db
    .select()
    .from(memberships)
    .where(eq(memberships.userId, session.user.id))
    .orderBy(desc(memberships.createdAt))
    .limit(1);

  if (!isMembershipCurrentlyActive(latestMembership)) {
    return NextResponse.json(
      {
        error:
          "An active membership is required before requesting learning-platform access. Please activate or renew your membership first.",
      },
      { status: 403 }
    );
  }

  const [existing] = await db
    .select()
    .from(learningPlatformAccess)
    .where(
      and(
        eq(learningPlatformAccess.userId, session.user.id),
        eq(learningPlatformAccess.platformKey, parsed.data.platformKey)
      )
    )
    .limit(1);

  if (existing && (existing.status === "confirmed" || existing.status === "approved")) {
    return NextResponse.json(
      { error: "Access for this specific platform is already approved or confirmed." },
      { status: 409 }
    );
  }

  const now = new Date();
  let record;
  if (existing) {
    const [updated] = await db
      .update(learningPlatformAccess)
      .set({
        status: "pending",
        selectedCourses: parsed.data.selectedCourses,
        externalAccountEmail: parsed.data.externalAccountEmail.toLowerCase(),
        requestedAt: now,
        updatedAt: now,
      })
      .where(eq(learningPlatformAccess.id, existing.id))
      .returning();
    record = updated;
  } else {
    const [created] = await db
      .insert(learningPlatformAccess)
      .values({
        userId: session.user.id,
        platformKey: parsed.data.platformKey,
        status: "pending",
        selectedCourses: parsed.data.selectedCourses,
        externalAccountEmail: parsed.data.externalAccountEmail.toLowerCase(),
        requestedAt: now,
        updatedAt: now,
      })
      .returning();
    record = created;
  }

  const platformName =
    parsed.data.platformKey === "bonjour" ? "Bonjour E-Learning" : "WATT E-School";

  await sendEmailNotification({
    userId: session.user.id,
    to: session.user.email,
    subject: `${platformName} Access Request Received`,
    text: `Hello ${session.user.fullName},\n\nWe have received your separate access request for ${platformName}. Our team will review eligibility and update your status once submitted to and confirmed by the external provider.\n\nPlease note: Each learning platform is reviewed and confirmed independently, and course availability and access terms depend on the provider.\n\nLearning today. Building tomorrow.\nNana Bene I Foundation`,
    eventType: "learning_access_requested",
  });

  await writeAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "learning_platform_requested",
    entityType: "learning_platform_access",
    entityId: record.id,
    details: { platformKey: parsed.data.platformKey },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, record });
}

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = studyLogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid platform key." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(learningPlatformAccess)
    .where(
      and(
        eq(learningPlatformAccess.userId, session.user.id),
        eq(learningPlatformAccess.platformKey, parsed.data.platformKey),
        eq(learningPlatformAccess.status, "confirmed")
      )
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json(
      { error: "This platform must be confirmed before logging study sessions." },
      { status: 403 }
    );
  }

  const [updated] = await db
    .update(learningPlatformAccess)
    .set({
      lastStudiedAt: new Date(),
      studySessionCount: sql`${learningPlatformAccess.studySessionCount} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(learningPlatformAccess.id, existing.id))
    .returning();

  return NextResponse.json({ ok: true, record: updated });
}
