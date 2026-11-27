import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/security";

const prefsSchema = z.object({
  phone: z.string().trim().max(40).optional(),
  smsConsent: z.boolean(),
});

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = prefsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid preference values." }, { status: 400 });
  }

  const now = new Date();
  await db
    .update(users)
    .set({
      phone: parsed.data.phone !== undefined ? parsed.data.phone || null : session.user.phone,
      smsConsent: parsed.data.smsConsent,
      smsConsentUpdatedAt: now,
      updatedAt: now,
    })
    .where(eq(users.id, session.user.id));

  await writeAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "member_preferences_updated",
    entityType: "user",
    entityId: session.user.id,
    details: { smsConsent: parsed.data.smsConsent },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, smsConsent: parsed.data.smsConsent });
}
