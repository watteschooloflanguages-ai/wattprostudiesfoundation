import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { learningPlatformAccess, memberships, messages, users } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { sendEmailNotification, sendSmsNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/security";
import { getSiteSettings } from "@/lib/settings";

const updateAccessSchema = z.object({
  accessId: z.number().int().positive(),
  status: z.enum(["pending", "approved", "submitted", "confirmed", "rejected", "suspended"]),
  adminNotes: z.string().trim().max(1500).optional().default(""),
  externalAccountEmail: z.string().trim().email().optional().or(z.literal("")),
});

function escapeCsv(val: unknown): string {
  const s = String(val ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export async function GET(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.user.role !== "admin") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const platformFilter = searchParams.get("platform");

  const records = await db
    .select({
      id: learningPlatformAccess.id,
      platformKey: learningPlatformAccess.platformKey,
      status: learningPlatformAccess.status,
      selectedCourses: learningPlatformAccess.selectedCourses,
      externalAccountEmail: learningPlatformAccess.externalAccountEmail,
      adminNotes: learningPlatformAccess.adminNotes,
      requestedAt: learningPlatformAccess.requestedAt,
      providerConfirmedAt: learningPlatformAccess.providerConfirmedAt,
      userFullName: users.fullName,
      userEmail: users.email,
      userPhone: users.phone,
      userId: users.id,
    })
    .from(learningPlatformAccess)
    .innerJoin(users, eq(learningPlatformAccess.userId, users.id))
    .orderBy(desc(learningPlatformAccess.updatedAt));

  const allMems = await db.select().from(memberships);

  const filtered = records.filter((r) => {
    if (platformFilter && platformFilter !== "all" && r.platformKey !== platformFilter) {
      return false;
    }
    return ["pending", "approved", "submitted", "confirmed"].includes(r.status);
  });

  const header = [
    "Record ID",
    "Platform",
    "Status",
    "Member Name",
    "Member Email",
    "External Platform Email",
    "Phone",
    "Membership Category",
    "Membership Status",
    "Selected Courses",
    "Requested At",
    "Provider Confirmed At",
    "Admin Notes",
  ];

  const rows = filtered.map((r) => {
    const mem = allMems.find((m) => m.userId === r.userId);
    return [
      r.id,
      r.platformKey === "bonjour" ? "Bonjour E-Learning" : "WATT E-School",
      r.status,
      r.userFullName,
      r.userEmail,
      r.externalAccountEmail || r.userEmail,
      r.userPhone || "",
      mem?.category || "none",
      mem?.status || "none",
      r.selectedCourses || "",
      r.requestedAt?.toISOString() || "",
      r.providerConfirmedAt?.toISOString() || "",
      r.adminNotes || "",
    ]
      .map(escapeCsv)
      .join(",");
  });

  const csv = [header.join(","), ...rows].join("\n");

  await writeAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "admin_exported_learning_access_csv",
    entityType: "learning_platform_access",
    entityId: platformFilter || "all",
    details: { rowCount: rows.length },
    ipAddress: getClientIp(req),
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="nana-bene-learning-access-${platformFilter || "all"}.csv"`,
    },
  });
}

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.user.role !== "admin") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const parsed = updateAccessSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid learning access update." }, { status: 400 });
  }

  // Strictly update ONLY this single platform record (never any other platform for the same user!)
  const [existing] = await db
    .select()
    .from(learningPlatformAccess)
    .where(eq(learningPlatformAccess.id, parsed.data.accessId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Platform access record not found." }, { status: 404 });
  }

  const now = new Date();
  const [updated] = await db
    .update(learningPlatformAccess)
    .set({
      status: parsed.data.status,
      adminNotes: parsed.data.adminNotes || null,
      externalAccountEmail:
        parsed.data.externalAccountEmail && parsed.data.externalAccountEmail.length > 0
          ? parsed.data.externalAccountEmail.toLowerCase()
          : existing.externalAccountEmail,
      approvedBy:
        parsed.data.status === "approved" || parsed.data.status === "confirmed"
          ? existing.approvedBy ?? session.user.id
          : existing.approvedBy,
      approvedAt:
        parsed.data.status === "approved" || parsed.data.status === "confirmed"
          ? existing.approvedAt ?? now
          : existing.approvedAt,
      providerConfirmedBy:
        parsed.data.status === "confirmed" ? session.user.id : existing.providerConfirmedBy,
      providerConfirmedAt:
        parsed.data.status === "confirmed" ? now : existing.providerConfirmedAt,
      updatedAt: now,
    })
    .where(eq(learningPlatformAccess.id, existing.id))
    .returning();

  const [member] = await db
    .select()
    .from(users)
    .where(eq(users.id, existing.userId))
    .limit(1);

  const settings = await getSiteSettings();
  const platformName =
    existing.platformKey === "bonjour" ? "Bonjour E-Learning" : "WATT E-School";
  const platformUrl =
    existing.platformKey === "bonjour" ? settings.bonjourUrl : settings.wattEschoolUrl;

  if (member) {
    const subject =
      parsed.data.status === "confirmed"
        ? `${platformName} Account Confirmed — Ready to Study`
        : `${platformName} Access Status Updated: ${parsed.data.status}`;

    const body =
      parsed.data.status === "confirmed"
        ? `Good news, ${member.fullName}! Your ${platformName} provider account has been confirmed. Sign in to your Member-Dashboard and click "Open ${platformName}" (${platformUrl}) to start studying. Please note this confirmation applies strictly to ${platformName}; other learning platforms are managed separately.`
        : `Hello ${member.fullName}, your ${platformName} access request status has been updated to: ${parsed.data.status.toUpperCase()}.${
            parsed.data.adminNotes ? ` Note: ${parsed.data.adminNotes}` : ""
          } (Each learning platform is tracked independently.)`;

    const emailRes = await sendEmailNotification({
      userId: member.id,
      to: member.email,
      subject,
      text: body,
      eventType: `learning_access_${parsed.data.status}`,
    });

    const smsRequested = parsed.data.status === "confirmed" && member.smsConsent;
    const smsRes = smsRequested
      ? await sendSmsNotification({
          userId: member.id,
          phone: member.phone,
          message: `Nana Bene I Foundation: Your ${platformName} account is confirmed! Visit your Member-Dashboard to start studying.`,
          eventType: "learning_access_confirmed",
          hasSmsConsent: true,
        })
      : { status: "not_requested" as const, detail: "" };

    await db.insert(messages).values({
      threadUserId: member.id,
      senderId: session.user.id,
      senderRole: "admin",
      subject,
      body,
      isReadByMember: false,
      isReadByAdmin: true,
      smsRequested,
      smsStatus: smsRes.status,
      smsDetail: smsRes.detail || null,
      emailStatus: emailRes.status,
    });
  }

  await writeAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "admin_learning_access_updated",
    entityType: "learning_platform_access",
    entityId: existing.id,
    details: {
      userId: existing.userId,
      platformKey: existing.platformKey,
      previousStatus: existing.status,
      newStatus: parsed.data.status,
      adminNotes: parsed.data.adminNotes,
    },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, record: updated });
}
