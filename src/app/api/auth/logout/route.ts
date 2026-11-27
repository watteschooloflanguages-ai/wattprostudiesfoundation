import { NextResponse } from "next/server";
import { destroyCurrentSession, getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/security";

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (session && !verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  if (session) {
    await writeAuditLog({
      actorId: session.user.id,
      actorEmail: session.user.email,
      action: "logout",
      entityType: "user",
      entityId: session.user.id,
      ipAddress: getClientIp(req),
    });
  }

  await destroyCurrentSession();
  return NextResponse.json({ ok: true });
}
