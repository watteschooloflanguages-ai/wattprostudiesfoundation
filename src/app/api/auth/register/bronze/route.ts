import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { memberships, payments, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  checkRateLimit,
  getClientIp,
  hashPassword,
  sanitizeUsernameBase,
  verifyRequestOrigin,
} from "@/lib/security";
import { createSession } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import {
  generatePaymentReference,
  initializePaystackTransaction,
} from "@/lib/paystack";
import { sendEmailNotification, sendSmsNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";
import { ensureDatabaseSeeded } from "@/db/seed";
import { formatGhs } from "@/lib/domain";

const bronzeRegisterSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name.").max(160),
  email: z.string().trim().email("Please enter a valid email address.").max(255),
  phone: z.string().trim().min(7, "Please enter a valid phone number.").max(40),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(128),
  smsConsent: z.boolean().optional().default(false),
  acknowledgeNoGuarantee: z.boolean().refine((v) => v === true, {
    message:
      "Please acknowledge that membership does not guarantee a scholarship or training place.",
  }),
  payNow: z.boolean().optional().default(true),
});

async function generateUniqueUsername(baseInput: string): Promise<string> {
  const base = sanitizeUsernameBase(baseInput);
  for (let i = 0; i < 10; i++) {
    const candidate = i === 0 ? base : `${base}${Math.floor(100 + Math.random() * 900)}`;
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, candidate))
      .limit(1);
    if (!existing) return candidate;
  }
  return `${base}_${Date.now().toString(36)}`;
}

export async function POST(req: Request) {
  await ensureDatabaseSeeded();
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(`reg-bronze:${ip}`, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many registration requests. Please wait ${limit.retryAfterSec} seconds.` },
      { status: 429 }
    );
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = bronzeRegisterSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please check all required fields." },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing) {
    return NextResponse.json(
      {
        code: "EMAIL_EXISTS",
        error:
          "An account with this email address already exists. Please sign in to your existing account or use Forgot your password rather than creating a duplicate account.",
      },
      { status: 409 }
    );
  }

  const settings = await getSiteSettings();
  const feeGhs = Number(settings.bronzeFeeGhs);
  const username = await generateUniqueUsername(email);
  const passwordHash = await hashPassword(parsed.data.password);

  const [createdUser] = await db
    .insert(users)
    .values({
      username,
      email,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      passwordHash,
      role: "member",
      smsConsent: parsed.data.smsConsent,
      smsConsentUpdatedAt: parsed.data.smsConsent ? new Date() : null,
      mustSetPassword: false,
    })
    .returning();

  const [createdMembership] = await db
    .insert(memberships)
    .values({
      userId: createdUser.id,
      category: "bronze",
      fundingType: "paid",
      status: "pending_payment",
      feeGhs: feeGhs.toFixed(2),
    })
    .returning();

  await createSession({
    userId: createdUser.id,
    rememberMe: false,
    ipAddress: ip,
    userAgent: req.headers.get("user-agent") || undefined,
  });

  await sendEmailNotification({
    userId: createdUser.id,
    to: createdUser.email,
    subject: "Welcome to Nana Bene I Foundation — Bronze Account Created",
    text: `Hello ${createdUser.fullName},\n\nYour Bronze member account (${createdUser.email}) has been created. Complete your annual membership fee of ${formatGhs(
      feeGhs
    )} through secure Paystack checkout to activate your one-year membership.\n\nPlease note that membership, scholarship applications, and learning-platform access are separate processes. Paying for membership does not guarantee a scholarship or training place.\n\nLearning today. Building tomorrow.\nNana Bene I Foundation`,
    eventType: "bronze_registered",
  });

  if (createdUser.smsConsent) {
    await sendSmsNotification({
      userId: createdUser.id,
      phone: createdUser.phone,
      message: `Welcome ${createdUser.fullName} to Nana Bene I Foundation. Complete your Bronze membership fee (${formatGhs(
        feeGhs
      )}) from your account to activate.`,
      eventType: "bronze_registered",
      hasSmsConsent: true,
    });
  }

  await writeAuditLog({
    actorId: createdUser.id,
    actorEmail: createdUser.email,
    action: "bronze_registration_created",
    entityType: "membership",
    entityId: createdMembership.id,
    details: { feeGhs, smsConsent: createdUser.smsConsent },
    ipAddress: ip,
  });

  let checkoutUrl = "/dashboard/member";
  let reference: string | null = null;

  if (parsed.data.payNow) {
    reference = generatePaymentReference("MEM");
    await db.insert(payments).values({
      reference,
      userId: createdUser.id,
      membershipId: createdMembership.id,
      purpose: "bronze_membership",
      amountGhs: feeGhs.toFixed(2),
      currency: "GHS",
      status: "pending",
      provider: "paystack",
    });

    const appOrigin =
      req.headers.get("origin") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "https://foundation.wattprostudies.com";
    const callbackUrl = `${appOrigin.replace(/\/$/, "")}/checkout/verify?reference=${encodeURIComponent(
      reference
    )}`;

    const initRes = await initializePaystackTransaction({
      email: createdUser.email,
      amountGhs: feeGhs,
      reference,
      callbackUrl,
      metadata: {
        purpose: "bronze_membership",
        membershipId: createdMembership.id,
        userId: createdUser.id,
      },
    });
    checkoutUrl = initRes.authorizationUrl;
  }

  return NextResponse.json({
    ok: true,
    reference,
    checkoutUrl,
    dashboardUrl: "/dashboard/member",
  });
}
