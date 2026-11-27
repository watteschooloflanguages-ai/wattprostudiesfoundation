import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq, or } from "drizzle-orm";
import {
  checkRateLimit,
  getClientIp,
  getSafeRedirectPath,
  verifyPassword,
  verifyRequestOrigin,
} from "@/lib/security";
import { createSession, getDefaultDashboardForUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { ensureDatabaseSeeded } from "@/db/seed";

const loginSchema = z.object({
  identifier: z.string().trim().min(2, "Please enter your email address or username."),
  password: z.string().min(1, "Please enter your password."),
  rememberMe: z.boolean().optional().default(false),
  next: z.string().optional(),
});

export async function POST(req: Request) {
  await ensureDatabaseSeeded();
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(`login:${ip}`, 15, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Please wait ${limit.retryAfterSec} seconds and try again.` },
      { status: 429 }
    );
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid login details." },
      { status: 400 }
    );
  }

  const normalized = parsed.data.identifier.toLowerCase();
  const [user] = await db
    .select()
    .from(users)
    .where(or(eq(users.email, normalized), eq(users.username, normalized)))
    .limit(1);

  if (!user) {
    return NextResponse.json(
      { error: "Invalid email/username or password." },
      { status: 401 }
    );
  }

  if (!user.isActive) {
    return NextResponse.json(
      { error: "This account is currently inactive. Please contact the Foundation team." },
      { status: 403 }
    );
  }

  if (user.mustSetPassword) {
    return NextResponse.json(
      {
        error:
          "Please use your beneficiary activation link or request a password reset to set your password for your first login.",
      },
      { status: 403 }
    );
  }

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) {
    await writeAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      action: "login_failed",
      entityType: "user",
      entityId: user.id,
      ipAddress: ip,
    });
    return NextResponse.json(
      { error: "Invalid email/username or password." },
      { status: 401 }
    );
  }

  const { csrfToken } = await createSession({
    userId: user.id,
    rememberMe: parsed.data.rememberMe,
    ipAddress: ip,
    userAgent: req.headers.get("user-agent") || undefined,
  });

  await writeAuditLog({
    actorId: user.id,
    actorEmail: user.email,
    action: "login_success",
    entityType: "user",
    entityId: user.id,
    details: { rememberMe: parsed.data.rememberMe },
    ipAddress: ip,
  });

  const defaultDest = getDefaultDashboardForUser({
    id: user.id,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role as "member" | "affiliate" | "admin",
    smsConsent: user.smsConsent,
    mustSetPassword: user.mustSetPassword,
    isActive: user.isActive,
    hasAffiliateProfile: user.role === "affiliate",
  });

  const redirectTo = parsed.data.next
    ? getSafeRedirectPath(parsed.data.next, defaultDest)
    : defaultDest;

  return NextResponse.json({
    ok: true,
    csrfToken,
    redirectTo,
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
    },
  });
}
