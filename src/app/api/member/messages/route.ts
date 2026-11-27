import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { messages } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import { sendEmailNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/security";

const sendMessageSchema = z.object({
  subject: z.string().trim().min(2, "Please enter a subject.").max(200),
  body: z.string().trim().min(3, "Please enter your message.").max(3000),
});

const markReadSchema = z.object({
  messageId: z.number().int().positive(),
  isRead: z.boolean(),
});

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = sendMessageSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid message." },
      { status: 400 }
    );
  }

  const [created] = await db
    .insert(messages)
    .values({
      threadUserId: session.user.id,
      senderId: session.user.id,
      senderRole: "member",
      subject: parsed.data.subject,
      body: parsed.data.body,
      isReadByMember: true,
      isReadByAdmin: false,
      smsRequested: false,
      smsStatus: "not_requested",
      emailStatus: "not_requested",
    })
    .returning();

  const settings = await getSiteSettings();
  await sendEmailNotification({
    userId: session.user.id,
    to: settings.contactEmail,
    subject: `[Member Inbox] ${parsed.data.subject} — ${session.user.fullName}`,
    text: `Member: ${session.user.fullName} (${session.user.email})\n\n${parsed.data.body}`,
    eventType: "member_to_admin_message",
  });

  await writeAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "member_sent_message_to_admin",
    entityType: "message",
    entityId: created.id,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, message: created });
}

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = markReadSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  await db
    .update(messages)
    .set({ isReadByMember: parsed.data.isRead })
    .where(
      and(
        eq(messages.id, parsed.data.messageId),
        eq(messages.threadUserId, session.user.id)
      )
    );

  return NextResponse.json({ ok: true });
}
