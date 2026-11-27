import { NextResponse } from "next/server";
import { db } from "@/db";
import { affiliates, memberships, users } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getCurrentSession } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import {
  calculateRenewalCountdown,
  canAffiliateEnrolBeneficiary,
  isAffiliateVisibleInDirectory,
} from "@/lib/domain";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const [affiliate] = await db
    .select()
    .from(affiliates)
    .where(eq(affiliates.userId, session.user.id))
    .limit(1);

  if (!affiliate) {
    return NextResponse.json(
      { error: "No affiliate organisation profile is associated with this account." },
      { status: 403 }
    );
  }

  const settings = await getSiteSettings();

  const [affiliateMembership] = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.userId, session.user.id), eq(memberships.category, "affiliate")))
    .orderBy(desc(memberships.createdAt))
    .limit(1);

  const beneficiaries = await db
    .select({
      membershipId: memberships.id,
      userId: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      mustSetPassword: users.mustSetPassword,
      status: memberships.status,
      fundingType: memberships.fundingType,
      startsAt: memberships.startsAt,
      expiresAt: memberships.expiresAt,
      createdAt: memberships.createdAt,
    })
    .from(memberships)
    .innerJoin(users, eq(memberships.userId, users.id))
    .where(eq(memberships.enrolledByAffiliateId, affiliate.id))
    .orderBy(desc(memberships.createdAt));

  const eligibility = canAffiliateEnrolBeneficiary(affiliate, affiliateMembership);
  const directoryVisible = isAffiliateVisibleInDirectory(affiliate, affiliateMembership);
  const renewalCountdown = calculateRenewalCountdown(
    affiliateMembership ?? null,
    settings.renewalReminderDays
  );

  return NextResponse.json({
    user: session.user,
    csrfToken: session.csrfToken,
    affiliate,
    membership: affiliateMembership ?? null,
    renewalCountdown,
    canEnrolBeneficiaries: eligibility.allowed,
    enrolmentBlockedReason: eligibility.reason ?? null,
    directoryVisible,
    beneficiaries,
    fees: {
      affiliateFeeGhs: settings.affiliateFeeGhs,
      beneficiaryFeeGhs: settings.beneficiaryFeeGhs,
    },
  });
}
