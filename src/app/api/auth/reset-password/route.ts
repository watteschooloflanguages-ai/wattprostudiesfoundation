import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { passwordTokens, sessions, users } from "@/db/schema";
import { and, eq, gt, isNull } from "drizzle-orm";
import {
  checkRateLimit,
  getClientIp,
  hashPassword,
  sha256,
  verifyRequestOrigin,
} from "@/lib/security";
import { createSession, getDefaultDashboardForUser } from "@/lib/auth";
import { sendEmailNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";

const resetSchema = z.object({
  token: z.string().min(20, "Invalid or incomplete security token."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(128, "Password is too long."),
});

export async function POST(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(`reset:${ip}`, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many attempts. Please wait ${limit.retryAfterSec} seconds.` },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = resetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid request." },
      { status: 400 }
    );
  }

  const tokenHash = sha256(parsed.data.token.trim());
  const now = new Date();

  const [tokenRow] = await db
    .select()
    .from(passwordTokens)
    .where(
      and(
        eq(passwordTokens.tokenHash, tokenHash),
        isNull(passwordTokens.usedAt),
        gt(passwordTokens.expiresAt, now)
      )
    )
    .limit(1);

  if (!tokenRow) {
    return NextResponse.json(
      { error: "This password link is invalid or has expired. Please request a new reset link." },
      { status: 400 }
    );
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, tokenRow.userId))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  const newHash = await hashPassword(parsed.data.password);

  await db
    .update(users)
    .set({
      passwordHash: newHash,
      mustSetPassword: false,
      updatedAt: now,
    })
    .where(eq(users.id, user.id));

  await db
    .update(passwordTokens)
    .set({ usedAt: now })
    .where(eq(passwordTokens.id, tokenRow.id));

  // Revoke previous sessions on password change
  await db.delete(sessions).where(eq(sessions.userId, user.id));

  await createSession({
    userId: user.id,
    rememberMe: false,
    ipAddress: ip,
    userAgent: req.headers.get("user-agent") || undefined,
  });

  await sendEmailNotification({
    userId: user.id,
    to: user.email,
    subject:
      tokenRow.purpose === "beneficiary_invite"
        ? "Your Nana Bene I Foundation account is now active"
        : "Your Nana Bene I Foundation password was updated",
    text: `Hello ${user.fullName},\n\nYour account password has been set successfully. You can now sign in to your Member-Dashboard to view your membership and learning-platform statuses.\n\nLearning today. Building tomorrow.\nNana Bene I Foundation`,
    eventType:
      tokenRow.purpose === "beneficiary_invite"
        ? "beneficiary_account_activated"
        : "password_reset_completed",
  });

  await writeAuditLog({
    actorId: user.id,
    actorEmail: user.email,
    action:
      tokenRow.purpose === "beneficiary_invite"
        ? "beneficiary_password_set"
        : "password_reset_completed",
    entityType: "user",
    entityId: user.id,
    ipAddress: ip,
  });

  const redirectTo = getDefaultDashboardForUser({
    id: user.id,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role as "member" | "affiliate" | "admin",
    smsConsent: user.smsConsent,
    mustSetPassword: false,
    isActive: user.isActive,
    hasAffiliateProfile: user.role === "affiliate",
  });

  return NextResponse.json({
    ok: true,
    purpose: tokenRow.purpose,
    redirectTo,
  });
}
