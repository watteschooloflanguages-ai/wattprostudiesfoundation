import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { passwordTokens, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  checkRateLimit,
  generateSecureToken,
  getClientIp,
  sha256,
  verifyRequestOrigin,
} from "@/lib/security";
import { sendEmailNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";
import { ensureDatabaseSeeded } from "@/db/seed";

const forgotSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export async function POST(req: Request) {
  await ensureDatabaseSeeded();
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(`forgot:${ip}`, 8, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Please wait ${limit.retryAfterSec} seconds before requesting another reset link.` },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = forgotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please enter a valid email address." },
      { status: 400 }
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  let emailStatus: string | undefined;

  if (user && user.isActive) {
    const rawToken = generateSecureToken(32);
    const tokenHash = sha256(rawToken);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await db.insert(passwordTokens).values({
      userId: user.id,
      tokenHash,
      purpose: "password_reset",
      expiresAt,
    });

    const origin =
      process.env.NEXT_PUBLIC_APP_URL ||
      req.headers.get("origin") ||
      "https://foundation.wattprostudies.com";
    const resetLink = `${origin.replace(/\/$/, "")}/reset-password?token=${rawToken}`;

    const mailRes = await sendEmailNotification({
      userId: user.id,
      to: user.email,
      subject: "Reset your Nana Bene I Foundation account password",
      text: `Hello ${user.fullName},\n\nWe received a request to reset the password for your Nana Bene I Foundation account.\n\nUse this secure link within 1 hour to choose a new password:\n${resetLink}\n\nIf you did not request this, you can safely ignore this message.\n\nLearning today. Building tomorrow.\nNana Bene I Foundation`,
      eventType: "password_reset_requested",
    });
    emailStatus = mailRes.status;

    await writeAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      action: "password_reset_requested",
      entityType: "user",
      entityId: user.id,
      details: { emailStatus: mailRes.status },
      ipAddress: ip,
    });
  }

  // Always return a non-enumerating response so account existence isn't exposed
  return NextResponse.json({
    ok: true,
    message:
      "If an active account matches that email address, a password reset link has been prepared and sent. Please check your inbox and spam folder.",
    deliveryNote:
      emailStatus === "not_configured"
        ? "Note: External SMTP email delivery is not configured in this local environment. Administrators can view reset logs in Admin-Dashboard."
        : undefined,
  });
}
