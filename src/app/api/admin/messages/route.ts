import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { memberships, messages, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { sendEmailNotification, sendSmsNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/security";
import { getSiteSettings } from "@/lib/settings";
import { calculateRenewalCountdown } from "@/lib/domain";

const sendAdminMessageSchema = z.object({
  mode: z.enum(["single", "renewal_reminders"]).optional().default("single"),
  memberUserId: z.number().int().positive().optional(),
  subject: z.string().trim().min(2).max(200).optional(),
  body: z.string().trim().min(2).max(3000).optional(),
  sendEmail: z.boolean().optional().default(true),
  sendSmsCopy: z.boolean().optional().default(false),
});

const markAdminReadSchema = z.object({
  messageId: z.number().int().positive(),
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

  const parsed = sendAdminMessageSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid message payload." }, { status: 400 });
  }

  // Renewal Reminder Batch Action
  if (parsed.data.mode === "renewal_reminders") {
    const settings = await getSiteSettings();
    const allMems = await db.select().from(memberships);
    const allUsers = await db.select().from(users);
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    let remindedCount = 0;
    for (const mem of allMems) {
      const countdown = calculateRenewalCountdown(mem, settings.renewalReminderDays);
      if (countdown.state === "expiring_soon" || countdown.state === "expired") {
        const member = userMap.get(mem.userId);
        if (!member) continue;
        const subject =
          countdown.state === "expired"
            ? "Membership Renewal Notice — Your Annual Membership Has Expired"
            : `Membership Renewal Reminder — ${countdown.daysRemaining} Days Remaining`;
        const body = `Hello ${member.fullName},\n\n${countdown.message}\n\nSign in to your Member-Dashboard to renew online via Paystack and keep your membership active.\n\nLearning today. Building tomorrow.\nNana Bene I Foundation`;

        const emailRes = await sendEmailNotification({
          userId: member.id,
          to: member.email,
          subject,
          text: body,
          eventType: "renewal_reminder",
        });

        const smsRes = parsed.data.sendSmsCopy
          ? await sendSmsNotification({
              userId: member.id,
              phone: member.phone,
              message: `Nana Bene I Foundation: ${countdown.message} Sign in to renew online.`,
              eventType: "renewal_reminder",
              hasSmsConsent: member.smsConsent,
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
          smsRequested: Boolean(parsed.data.sendSmsCopy),
          smsStatus: smsRes.status,
          smsDetail: smsRes.detail || null,
          emailStatus: emailRes.status,
        });

        await db
          .update(memberships)
          .set({ renewalReminderSentAt: new Date() })
          .where(eq(memberships.id, mem.id));

        remindedCount++;
      }
    }

    await writeAuditLog({
      actorId: session.user.id,
      actorEmail: session.user.email,
      action: "admin_sent_renewal_reminders",
      entityType: "membership",
      entityId: "batch",
      details: { remindedCount },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({
      ok: true,
      remindedCount,
      message:
        remindedCount > 0
          ? `Sent renewal reminders to ${remindedCount} member(s) expiring within ${settings.renewalReminderDays} days or already expired.`
          : "No memberships are currently expiring soon or expired.",
    });
  }

  // Single member message
  if (!parsed.data.memberUserId || !parsed.data.subject || !parsed.data.body) {
    return NextResponse.json(
      { error: "Member recipient, subject, and message body are required." },
      { status: 400 }
    );
  }

  const [member] = await db
    .select()
    .from(users)
    .where(eq(users.id, parsed.data.memberUserId))
    .limit(1);

  if (!member) {
    return NextResponse.json({ error: "Member account not found." }, { status: 404 });
  }

  const emailRes = parsed.data.sendEmail
    ? await sendEmailNotification({
        userId: member.id,
        to: member.email,
        subject: parsed.data.subject,
        text: parsed.data.body,
        eventType: "admin_member_message",
      })
    : { status: "not_requested" as const, detail: "" };

  const smsRes = parsed.data.sendSmsCopy
    ? await sendSmsNotification({
        userId: member.id,
        phone: member.phone,
        message: `Nana Bene I Foundation: ${parsed.data.subject} - ${parsed.data.body.slice(0, 220)}`,
        eventType: "admin_member_message",
        hasSmsConsent: member.smsConsent,
      })
    : { status: "not_requested" as const, detail: "" };

  const [created] = await db
    .insert(messages)
    .values({
      threadUserId: member.id,
      senderId: session.user.id,
      senderRole: "admin",
      subject: parsed.data.subject,
      body: parsed.data.body,
      isReadByMember: false,
      isReadByAdmin: true,
      smsRequested: Boolean(parsed.data.sendSmsCopy),
      smsStatus: smsRes.status,
      smsDetail: smsRes.detail || null,
      emailStatus: emailRes.status,
    })
    .returning();

  await writeAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "admin_sent_member_message",
    entityType: "message",
    entityId: created.id,
    details: {
      memberEmail: member.email,
      emailStatus: emailRes.status,
      smsStatus: smsRes.status,
    },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({
    ok: true,
    message: created,
    delivery: {
      onSite: "delivered",
      email: emailRes,
      sms: smsRes,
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

  const parsed = markAdminReadSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid message id." }, { status: 400 });
  }

  await db
    .update(messages)
    .set({ isReadByAdmin: true })
    .where(eq(messages.id, parsed.data.messageId));

  return NextResponse.json({ ok: true });
}
