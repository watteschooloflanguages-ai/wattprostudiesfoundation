import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { affiliates, memberships, passwordTokens, payments, users } from "@/db/schema";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { canAffiliateEnrolBeneficiary, formatGhs } from "@/lib/domain";
import { getSiteSettings } from "@/lib/settings";
import {
  generateSecureToken,
  getClientIp,
  hashPassword,
  sanitizeUsernameBase,
  sha256,
} from "@/lib/security";
import {
  generatePaymentReference,
  initializePaystackTransaction,
} from "@/lib/paystack";
import { sendEmailNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";

const enrolBeneficiarySchema = z.object({
  fullName: z.string().trim().min(2, "Beneficiary full name is required.").max(160),
  email: z.string().trim().email("Valid beneficiary email address is required.").max(255),
  phone: z.string().trim().min(7, "Beneficiary phone number is required.").max(40),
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
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const [affiliate] = await db
    .select()
    .from(affiliates)
    .where(eq(affiliates.userId, session.user.id))
    .limit(1);

  if (!affiliate) {
    return NextResponse.json(
      { error: "Only approved Affiliate organisations can enrol beneficiaries." },
      { status: 403 }
    );
  }

  const [affiliateMembership] = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.userId, session.user.id), eq(memberships.category, "affiliate")))
    .orderBy(desc(memberships.createdAt))
    .limit(1);

  const eligibility = canAffiliateEnrolBeneficiary(affiliate, affiliateMembership);
  if (!eligibility.allowed) {
    return NextResponse.json(
      { error: eligibility.reason || "Affiliate is not eligible to enrol beneficiaries." },
      { status: 403 }
    );
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = enrolBeneficiarySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please check beneficiary details." },
      { status: 400 }
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const [existingUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existingUser) {
    return NextResponse.json(
      {
        error:
          "An account with this beneficiary email already exists. Ask the learner to sign in or contact the Foundation team to link an existing account.",
      },
      { status: 409 }
    );
  }

  const settings = await getSiteSettings();
  const beneficiaryFeeGhs = Number(settings.beneficiaryFeeGhs);
  const username = await generateUniqueUsername(normalizedEmail);

  // Never generate or send plaintext passwords! Store an unguessable random hash and issue a secure one-time invite token.
  const lockedPlaceholderHash = await hashPassword(generateSecureToken(32));

  const [beneficiaryUser] = await db
    .insert(users)
    .values({
      username,
      email: normalizedEmail,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      passwordHash: lockedPlaceholderHash,
      role: "member",
      smsConsent: false,
      mustSetPassword: true,
    })
    .returning();

  const [beneficiaryMembership] = await db
    .insert(memberships)
    .values({
      userId: beneficiaryUser.id,
      category: "beneficiary",
      fundingType: "affiliate_funded",
      status: "pending_payment",
      enrolledByAffiliateId: affiliate.id,
      feeGhs: beneficiaryFeeGhs.toFixed(2),
    })
    .returning();

  // Issue 72-hour secure one-time set-password invite token
  const rawInviteToken = generateSecureToken(32);
  const inviteExpiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
  await db.insert(passwordTokens).values({
    userId: beneficiaryUser.id,
    tokenHash: sha256(rawInviteToken),
    purpose: "beneficiary_invite",
    expiresAt: inviteExpiresAt,
  });

  const appOrigin =
    req.headers.get("origin") ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://foundation.wattprostudies.com";
  const inviteUrl = `${appOrigin.replace(/\/$/, "")}/set-password?token=${rawInviteToken}`;

  await sendEmailNotification({
    userId: beneficiaryUser.id,
    to: beneficiaryUser.email,
    subject: `You have been enrolled by ${affiliate.organisationName} — Set your Nana Bene I Foundation password`,
    text: `Hello ${beneficiaryUser.fullName},\n\n${affiliate.organisationName} has enrolled you as a Beneficiary Member with Nana Bene I Foundation.\n\nTo activate your personal Member-Dashboard account, use this secure one-time link within 72 hours to set your own password:\n${inviteUrl}\n\nYour password is never sent by email. Once set, you can sign in to view your membership status and learning-platform statuses.\n\nLearning today. Building tomorrow.\nNana Bene I Foundation`,
    eventType: "beneficiary_invite_sent",
  });

  let checkoutUrl: string | null = null;
  let paymentReference: string | null = null;

  if (parsed.data.payNow) {
    paymentReference = generatePaymentReference("BEN");
    await db.insert(payments).values({
      reference: paymentReference,
      userId: session.user.id,
      membershipId: beneficiaryMembership.id,
      affiliateId: affiliate.id,
      purpose: "beneficiary_enrolment",
      amountGhs: beneficiaryFeeGhs.toFixed(2),
      currency: "GHS",
      status: "pending",
      provider: "paystack",
    });

    const callbackUrl = `${appOrigin.replace(/\/$/, "")}/checkout/verify?reference=${encodeURIComponent(
      paymentReference
    )}`;
    const initRes = await initializePaystackTransaction({
      email: session.user.email,
      amountGhs: beneficiaryFeeGhs,
      reference: paymentReference,
      callbackUrl,
      metadata: {
        purpose: "beneficiary_enrolment",
        affiliateId: affiliate.id,
        beneficiaryUserId: beneficiaryUser.id,
        membershipId: beneficiaryMembership.id,
      },
    });
    checkoutUrl = initRes.authorizationUrl;
  }

  await writeAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "beneficiary_enrolled_by_affiliate",
    entityType: "membership",
    entityId: beneficiaryMembership.id,
    details: {
      affiliateId: affiliate.id,
      beneficiaryEmail: beneficiaryUser.email,
      beneficiaryFeeGhs: formatGhs(beneficiaryFeeGhs),
      paymentReference,
    },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({
    ok: true,
    beneficiary: {
      userId: beneficiaryUser.id,
      membershipId: beneficiaryMembership.id,
      fullName: beneficiaryUser.fullName,
      email: beneficiaryUser.email,
    },
    inviteUrl,
    paymentReference,
    checkoutUrl,
    feeGhs: beneficiaryFeeGhs,
  });
}

const resendInviteSchema = z.object({
  beneficiaryUserId: z.number().int().positive(),
});

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const [affiliate] = await db
    .select()
    .from(affiliates)
    .where(eq(affiliates.userId, session.user.id))
    .limit(1);

  if (!affiliate) {
    return NextResponse.json({ error: "Affiliate profile not found." }, { status: 403 });
  }

  const [affiliateMembership] = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.userId, session.user.id), eq(memberships.category, "affiliate")))
    .orderBy(desc(memberships.createdAt))
    .limit(1);

  const eligibility = canAffiliateEnrolBeneficiary(affiliate, affiliateMembership);
  if (!eligibility.allowed) {
    return NextResponse.json(
      { error: eligibility.reason || "Affiliate is not eligible." },
      { status: 403 }
    );
  }

  const parsed = resendInviteSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid beneficiary ID." }, { status: 400 });
  }

  // Verify this beneficiary belongs to this affiliate
  const [benMem] = await db
    .select()
    .from(memberships)
    .where(
      and(
        eq(memberships.userId, parsed.data.beneficiaryUserId),
        eq(memberships.enrolledByAffiliateId, affiliate.id)
      )
    )
    .limit(1);

  if (!benMem) {
    return NextResponse.json({ error: "Beneficiary not found under your organisation." }, { status: 404 });
  }

  const [beneficiaryUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, parsed.data.beneficiaryUserId))
    .limit(1);

  if (!beneficiaryUser) {
    return NextResponse.json({ error: "Beneficiary account not found." }, { status: 404 });
  }

  if (!beneficiaryUser.mustSetPassword) {
    return NextResponse.json(
      { error: "This learner has already activated their account. They can use Forgot Password if needed." },
      { status: 409 }
    );
  }

  // Invalidate prior unused invite tokens before issuing a fresh 72-hour invite token
  const now = new Date();
  await db
    .update(passwordTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(passwordTokens.userId, beneficiaryUser.id),
        eq(passwordTokens.purpose, "beneficiary_invite"),
        isNull(passwordTokens.usedAt)
      )
    );

  const rawInviteToken = generateSecureToken(32);
  const inviteExpiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
  await db.insert(passwordTokens).values({
    userId: beneficiaryUser.id,
    tokenHash: sha256(rawInviteToken),
    purpose: "beneficiary_invite",
    expiresAt: inviteExpiresAt,
  });

  const appOrigin =
    req.headers.get("origin") ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://foundation.wattprostudies.com";
  const inviteUrl = `${appOrigin.replace(/\/$/, "")}/set-password?token=${rawInviteToken}`;

  await sendEmailNotification({
    userId: beneficiaryUser.id,
    to: beneficiaryUser.email,
    subject: `Reminder: Set your Nana Bene I Foundation account password`,
    text: `Hello ${beneficiaryUser.fullName},\n\n${affiliate.organisationName} sent you a fresh one-time activation link to set your personal password for your Nana Bene I Foundation account (valid 72 hours):\n${inviteUrl}\n\nLearning today. Building tomorrow.`,
    eventType: "beneficiary_invite_resent",
  });

  await writeAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "beneficiary_invite_resent",
    entityType: "user",
    entityId: beneficiaryUser.id,
    details: { affiliateId: affiliate.id, beneficiaryEmail: beneficiaryUser.email },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({
    ok: true,
    fullName: beneficiaryUser.fullName,
    email: beneficiaryUser.email,
    inviteUrl,
  });
}
