import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { memberships } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/security";

const updateStatusSchema = z.object({
  membershipId: z.number().int().positive(),
  status: z.enum(["pending_payment", "active", "expired", "suspended", "cancelled"]),
  reason: z.string().trim().max(400).optional(),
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

  const parsed = updateStatusSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid membership status update." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(memberships)
    .where(eq(memberships.id, parsed.data.membershipId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Membership record not found." }, { status: 404 });
  }

  const [updated] = await db
    .update(memberships)
    .set({ status: parsed.data.status, updatedAt: new Date() })
    .where(eq(memberships.id, existing.id))
    .returning();

  await writeAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "admin_membership_status_changed",
    entityType: "membership",
    entityId: existing.id,
    details: {
      previousStatus: existing.status,
      newStatus: parsed.data.status,
      reason: parsed.data.reason || null,
    },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, membership: updated });
}
