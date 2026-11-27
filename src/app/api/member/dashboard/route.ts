import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  affiliates,
  learningPlatformAccess,
  memberships,
  messages,
  payments,
  scholarshipApplications,
  studyGoals,
} from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getCurrentSession } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import {
  calculateRenewalCountdown,
  getApprovedPlatformLaunchUrl,
  isMembershipCurrentlyActive,
} from "@/lib/domain";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const settings = await getSiteSettings();
  const userId = session.user.id;

  const userMemberships = await db
    .select()
    .from(memberships)
    .where(eq(memberships.userId, userId))
    .orderBy(desc(memberships.createdAt));

  const primaryMembership = userMemberships[0] ?? null;

  let enrolledByAffiliateName: string | null = null;
  if (primaryMembership?.enrolledByAffiliateId) {
    const [aff] = await db
      .select({ organisationName: affiliates.organisationName })
      .from(affiliates)
      .where(eq(affiliates.id, primaryMembership.enrolledByAffiliateId))
      .limit(1);
    enrolledByAffiliateName = aff?.organisationName ?? null;
  }

  const [ownAffiliate] = await db
    .select({ approvalStatus: affiliates.approvalStatus })
    .from(affiliates)
    .where(eq(affiliates.userId, userId))
    .limit(1);

  const userPayments = await db
    .select()
    .from(payments)
    .where(eq(payments.userId, userId))
    .orderBy(desc(payments.createdAt));

  const userMessages = await db
    .select()
    .from(messages)
    .where(eq(messages.threadUserId, userId))
    .orderBy(desc(messages.createdAt));

  const rawAccess = await db
    .select()
    .from(learningPlatformAccess)
    .where(eq(learningPlatformAccess.userId, userId));

  const platformUrls = {
    bonjourUrl: settings.bonjourUrl,
    wattEschoolUrl: settings.wattEschoolUrl,
  };

  // Always represent Bonjour and WATT E-School as strictly independent records
  const platforms = (["bonjour", "watt_eschool"] as const).map((platformKey) => {
    const record = rawAccess.find((r) => r.platformKey === platformKey) ?? null;
    const launchUrl = getApprovedPlatformLaunchUrl(record, platformUrls);
    return {
      platformKey,
      platformName: platformKey === "bonjour" ? "Bonjour E-Learning" : "WATT E-School",
      record,
      launchUrl,
    };
  });

  const goals = await db
    .select()
    .from(studyGoals)
    .where(eq(studyGoals.userId, userId))
    .orderBy(desc(studyGoals.lastStudiedAt));

  const userApplications = await db
    .select({
      id: scholarshipApplications.id,
      reference: scholarshipApplications.reference,
      courseCategories: scholarshipApplications.courseCategories,
      subscriptionOption: scholarshipApplications.subscriptionOption,
      reviewStatus: scholarshipApplications.reviewStatus,
      createdAt: scholarshipApplications.createdAt,
    })
    .from(scholarshipApplications)
    .where(eq(scholarshipApplications.userId, userId))
    .orderBy(desc(scholarshipApplications.createdAt));

  const renewalCountdown = calculateRenewalCountdown(
    primaryMembership,
    settings.renewalReminderDays
  );

  return NextResponse.json({
    user: session.user,
    csrfToken: session.csrfToken,
    membership: primaryMembership,
    enrolledByAffiliateName,
    affiliateApprovalStatus: ownAffiliate?.approvalStatus ?? null,
    isMembershipActive: isMembershipCurrentlyActive(primaryMembership),
    renewalCountdown,
    memberships: userMemberships,
    payments: userPayments,
    messages: userMessages,
    unreadCount: userMessages.filter((m) => m.senderRole === "admin" && !m.isReadByMember).length,
    platforms,
    studyGoals: goals,
    applications: userApplications,
    fees: {
      bronzeFeeGhs: settings.bronzeFeeGhs,
      affiliateFeeGhs: settings.affiliateFeeGhs,
      beneficiaryFeeGhs: settings.beneficiaryFeeGhs,
    },
    renewalPolicy: settings.renewalPolicy,
    supportContact: {
      email: settings.contactEmail,
      phone: settings.contactPhone,
      whatsappNumber: settings.whatsappNumber,
    },
  });
}
