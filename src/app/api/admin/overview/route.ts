import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  affiliates,
  auditLogs,
  contactInquiries,
  donations,
  faqItems,
  learningPlatformAccess,
  memberships,
  messages,
  notificationLogs,
  payments,
  scholarshipApplications,
  users,
} from "@/db/schema";
import { asc, desc, eq } from "drizzle-orm";
import { getCurrentSession } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import { calculateRevenueMetrics, isMembershipCurrentlyActive } from "@/lib/domain";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.role !== "admin") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }

  const [
    allUsers,
    allMemberships,
    allAffiliates,
    allApplications,
    allLearningAccess,
    allPayments,
    allDonations,
    allMessages,
    allFaqs,
    allInquiries,
    recentNotifications,
    recentAuditLogs,
    settings,
  ] = await Promise.all([
    db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        fullName: users.fullName,
        phone: users.phone,
        role: users.role,
        smsConsent: users.smsConsent,
        mustSetPassword: users.mustSetPassword,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt)),
    db.select().from(memberships).orderBy(desc(memberships.createdAt)),
    db.select().from(affiliates).orderBy(desc(affiliates.createdAt)),
    db.select().from(scholarshipApplications).orderBy(desc(scholarshipApplications.createdAt)),
    db.select().from(learningPlatformAccess).orderBy(desc(learningPlatformAccess.updatedAt)),
    db.select().from(payments).orderBy(desc(payments.createdAt)),
    db.select().from(donations).orderBy(desc(donations.createdAt)),
    db.select().from(messages).orderBy(desc(messages.createdAt)).limit(200),
    db.select().from(faqItems).orderBy(asc(faqItems.sortOrder)),
    db.select().from(contactInquiries).orderBy(desc(contactInquiries.createdAt)).limit(50),
    db.select().from(notificationLogs).orderBy(desc(notificationLogs.createdAt)).limit(100),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(150),
    getSiteSettings(),
  ]);

  const userMap = new Map(allUsers.map((u) => [u.id, u]));

  const membersWithMembership = allUsers.map((u) => {
    const userMems = allMemberships.filter((m) => m.userId === u.id);
    return {
      ...u,
      latestMembership: userMems[0] ?? null,
      membershipCount: userMems.length,
    };
  });

  const affiliatesEnriched = allAffiliates.map((a) => {
    const owner = userMap.get(a.userId) ?? null;
    const affMem = allMemberships.find(
      (m) => m.userId === a.userId && m.category === "affiliate"
    );
    const beneficiaryCount = allMemberships.filter(
      (m) => m.enrolledByAffiliateId === a.id
    ).length;
    return {
      ...a,
      ownerName: owner?.fullName ?? "Unknown",
      ownerEmail: owner?.email ?? "",
      membershipStatus: affMem?.status ?? "none",
      membershipExpiresAt: affMem?.expiresAt ?? null,
      beneficiaryCount,
    };
  });

  const learningAccessEnriched = allLearningAccess.map((rec) => {
    const u = userMap.get(rec.userId);
    const mem = allMemberships.find((m) => m.userId === rec.userId);
    return {
      ...rec,
      userFullName: u?.fullName ?? "Unknown",
      userEmail: u?.email ?? "",
      membershipCategory: mem?.category ?? "none",
      membershipStatus: mem?.status ?? "none",
    };
  });

  const messagesEnriched = allMessages.map((m) => {
    const threadUser = userMap.get(m.threadUserId);
    return {
      ...m,
      memberName: threadUser?.fullName ?? "Unknown",
      memberEmail: threadUser?.email ?? "",
      memberSmsConsent: threadUser?.smsConsent ?? false,
    };
  });

  const activeBronzeCount = allMemberships.filter(
    (m) => m.category === "bronze" && isMembershipCurrentlyActive(m)
  ).length;
  const activeAffiliateCount = allMemberships.filter(
    (m) => m.category === "affiliate" && isMembershipCurrentlyActive(m)
  ).length;
  const beneficiaryCount = allMemberships.filter((m) => m.category === "beneficiary").length;
  const expiredOrSuspendedCount = allMemberships.filter(
    (m) =>
      m.status === "expired" ||
      m.status === "suspended" ||
      (m.status === "active" && !isMembershipCurrentlyActive(m))
  ).length;
  const complimentaryGrantCount = allMemberships.filter(
    (m) => m.fundingType === "complimentary" || m.fundingType === "sponsored"
  ).length;

  const revenue = calculateRevenueMetrics(
    allPayments,
    allDonations,
    complimentaryGrantCount
  );

  const metrics = {
    activeBronze: activeBronzeCount,
    activeAffiliates: activeAffiliateCount,
    beneficiaries: beneficiaryCount,
    pendingAffiliates: allAffiliates.filter((a) => a.approvalStatus === "pending").length,
    pendingApplications: allApplications.filter((a) => a.reviewStatus === "pending").length,
    pendingPayments: allPayments.filter((p) => p.status === "pending").length,
    verifiedPayments: allPayments.filter((p) => p.status === "verified").length,
    paidMembershipRevenueGhs: revenue.paidMembershipRevenueGhs,
    verifiedDonationsCount: allDonations.filter((d) => d.status === "verified").length,
    verifiedDonationTotalGhs: revenue.verifiedDonationTotalGhs,
    complimentaryGrants: revenue.complimentaryGrantCount,
    expiredOrSuspended: expiredOrSuspendedCount,
    pendingLearningAccess: allLearningAccess.filter((l) => l.status === "pending").length,
    unreadMemberMessages: allMessages.filter(
      (m) => m.senderRole === "member" && !m.isReadByAdmin
    ).length,
  };

  return NextResponse.json({
    csrfToken: session.csrfToken,
    metrics,
    members: membersWithMembership,
    affiliates: affiliatesEnriched,
    applications: allApplications,
    learningAccess: learningAccessEnriched,
    payments: allPayments.map((p) => ({
      ...p,
      userEmail: p.userId ? userMap.get(p.userId)?.email ?? "" : "",
      userFullName: p.userId ? userMap.get(p.userId)?.fullName ?? "" : "",
    })),
    donations: allDonations,
    messages: messagesEnriched,
    faqs: allFaqs,
    inquiries: allInquiries,
    notificationLogs: recentNotifications,
    auditLogs: recentAuditLogs,
    settings,
  });
}
