import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { affiliates, memberships, payments } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import {
  generatePaymentReference,
  initializePaystackTransaction,
} from "@/lib/paystack";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/security";

const initPaymentSchema = z.object({
  membershipId: z.number().int().positive().optional(),
  purpose: z.enum([
    "bronze_membership",
    "bronze_renewal",
    "affiliate_membership",
    "affiliate_renewal",
    "beneficiary_enrolment",
    "beneficiary_renewal",
  ]),
});

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = initPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payment request." }, { status: 400 });
  }

  const settings = await getSiteSettings();
  let targetMembershipId = parsed.data.membershipId;
  let amountGhs = Number(settings.bronzeFeeGhs);
  let affiliateId: number | null = null;

  if (
    parsed.data.purpose === "affiliate_membership" ||
    parsed.data.purpose === "affiliate_renewal"
  ) {
    const [aff] = await db
      .select()
      .from(affiliates)
      .where(eq(affiliates.userId, session.user.id))
      .limit(1);

    if (!aff) {
      return NextResponse.json({ error: "Affiliate profile not found." }, { status: 404 });
    }
    if (aff.approvalStatus !== "approved") {
      return NextResponse.json(
        {
          error:
            "Your affiliate organisation must be approved by the Foundation before paying for Affiliate membership.",
        },
        { status: 403 }
      );
    }
    affiliateId = aff.id;
    amountGhs = Number(settings.affiliateFeeGhs);
  } else if (
    parsed.data.purpose === "beneficiary_enrolment" ||
    parsed.data.purpose === "beneficiary_renewal"
  ) {
    const [aff] = await db
      .select()
      .from(affiliates)
      .where(eq(affiliates.userId, session.user.id))
      .limit(1);
    if (!aff || aff.approvalStatus !== "approved") {
      return NextResponse.json(
        { error: "Only approved affiliates can pay for beneficiary enrolments." },
        { status: 403 }
      );
    }
    affiliateId = aff.id;
    amountGhs = Number(settings.beneficiaryFeeGhs);
  } else {
    amountGhs = Number(settings.bronzeFeeGhs);
  }

  // Locate or create membership record for current user (or affiliate's beneficiary)
  if (targetMembershipId) {
    const [mem] = await db
      .select()
      .from(memberships)
      .where(eq(memberships.id, targetMembershipId))
      .limit(1);

    if (!mem) {
      return NextResponse.json({ error: "Membership record not found." }, { status: 404 });
    }
    const ownsDirectly = mem.userId === session.user.id;
    const ownsAsAffiliate = affiliateId !== null && mem.enrolledByAffiliateId === affiliateId;
    if (!ownsDirectly && !ownsAsAffiliate) {
      return NextResponse.json({ error: "Access denied for this membership record." }, { status: 403 });
    }
  } else {
    const [latest] = await db
      .select()
      .from(memberships)
      .where(eq(memberships.userId, session.user.id))
      .orderBy(desc(memberships.createdAt))
      .limit(1);

    if (latest) {
      targetMembershipId = latest.id;
    } else {
      const category = parsed.data.purpose.startsWith("affiliate") ? "affiliate" : "bronze";
      const [created] = await db
        .insert(memberships)
        .values({
          userId: session.user.id,
          category,
          fundingType: "paid",
          status: "pending_payment",
          feeGhs: amountGhs.toFixed(2),
        })
        .returning();
      targetMembershipId = created.id;
    }
  }

  const refPrefix = parsed.data.purpose.startsWith("beneficiary") ? "BEN" : "MEM";
  const reference = generatePaymentReference(refPrefix);

  await db.insert(payments).values({
    reference,
    userId: session.user.id,
    membershipId: targetMembershipId,
    affiliateId,
    purpose: parsed.data.purpose,
    amountGhs: amountGhs.toFixed(2),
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
    email: session.user.email,
    amountGhs,
    reference,
    callbackUrl,
    metadata: {
      purpose: parsed.data.purpose,
      membershipId: targetMembershipId,
      userId: session.user.id,
      affiliateId,
    },
  });

  await writeAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "payment_initialized",
    entityType: "payment",
    entityId: reference,
    details: { purpose: parsed.data.purpose, amountGhs, mode: initRes.mode },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({
    ok: true,
    reference,
    amountGhs,
    mode: initRes.mode,
    authorizationUrl: initRes.authorizationUrl,
  });
}
