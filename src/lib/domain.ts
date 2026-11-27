export type PlatformKey = "bonjour" | "watt_eschool";

export type PlatformAccessStatus =
  | "pending"
  | "approved"
  | "submitted"
  | "confirmed"
  | "rejected"
  | "suspended";

export type MembershipCategory = "bronze" | "affiliate" | "beneficiary";
export type MembershipStatus =
  | "pending_payment"
  | "active"
  | "expired"
  | "suspended"
  | "cancelled";

export type FundingType = "paid" | "complimentary" | "sponsored" | "affiliate_funded";

export type RenewalPolicy = "calendar_year" | "rolling_year";

export interface AffiliateEligibilityInput {
  approvalStatus: string;
}

export interface MembershipSummaryInput {
  status: string;
  expiresAt: Date | string | null;
}

export interface PlatformAccessInput {
  platformKey: string;
  status: string;
}

export interface PlatformUrls {
  bonjourUrl: string;
  wattEschoolUrl: string;
}

export function isMembershipCurrentlyActive(
  membership: MembershipSummaryInput | null | undefined,
  now: Date = new Date()
): boolean {
  if (!membership) return false;
  if (membership.status !== "active") return false;
  if (!membership.expiresAt) return true;
  const expiry =
    membership.expiresAt instanceof Date
      ? membership.expiresAt
      : new Date(membership.expiresAt);
  return expiry.getTime() > now.getTime();
}

export function canAffiliateEnrolBeneficiary(
  affiliate: AffiliateEligibilityInput | null | undefined,
  affiliateMembership: MembershipSummaryInput | null | undefined,
  now: Date = new Date()
): { allowed: boolean; reason?: string } {
  if (!affiliate) {
    return { allowed: false, reason: "No affiliate organisation profile was found for this account." };
  }
  if (affiliate.approvalStatus === "pending") {
    return {
      allowed: false,
      reason:
        "Your affiliate application is pending administrative review. Beneficiary enrolment unlocks once approved and membership is active.",
    };
  }
  if (affiliate.approvalStatus === "rejected") {
    return {
      allowed: false,
      reason:
        "Your affiliate application was not approved. Please contact the Foundation team if you believe this is in error.",
    };
  }
  if (affiliate.approvalStatus !== "approved") {
    return {
      allowed: false,
      reason: "Only approved affiliate organisations can enrol beneficiaries.",
    };
  }
  if (!affiliateMembership) {
    return {
      allowed: false,
      reason:
        "Your organisation is approved, but an active Affiliate membership is required before enrolling beneficiaries.",
    };
  }
  if (affiliateMembership.status === "pending_payment") {
    return {
      allowed: false,
      reason:
        "Please complete your annual Affiliate membership payment before enrolling beneficiaries.",
    };
  }
  if (affiliateMembership.status === "suspended") {
    return {
      allowed: false,
      reason: "Your Affiliate membership is currently suspended. Contact the Foundation team for support.",
    };
  }
  if (!isMembershipCurrentlyActive(affiliateMembership, now)) {
    return {
      allowed: false,
      reason:
        "Your Affiliate membership has expired or is inactive. Please renew online to enrol beneficiaries.",
    };
  }
  return { allowed: true };
}

export function isAffiliateVisibleInDirectory(
  affiliate: { approvalStatus: string; directoryConsent: boolean } | null | undefined,
  affiliateMembership: MembershipSummaryInput | null | undefined,
  now: Date = new Date()
): boolean {
  if (!affiliate) return false;
  if (!affiliate.directoryConsent) return false;
  if (affiliate.approvalStatus !== "approved") return false;
  return isMembershipCurrentlyActive(affiliateMembership, now);
}

export function getApprovedPlatformLaunchUrl(
  access: PlatformAccessInput | null | undefined,
  urls: PlatformUrls
): string | null {
  if (!access) return null;
  // Section 13: Only confirmed provider accounts get an active launch button,
  // opening strictly the specific provider approved & confirmed for that user.
  if (access.status !== "confirmed") return null;
  if (access.platformKey === "bonjour") return urls.bonjourUrl;
  if (access.platformKey === "watt_eschool") return urls.wattEschoolUrl;
  return null;
}

export function calculateMembershipPeriod(
  policy: RenewalPolicy,
  commencementDateStr: string,
  referenceDate: Date = new Date(),
  existing?: {
    status?: string | null;
    startsAt?: Date | string | null;
    expiresAt?: Date | string | null;
    isRenewal?: boolean;
  }
): { startsAt: Date; expiresAt: Date } {
  const ref = new Date(referenceDate);
  const existingExpiry = existing?.expiresAt
    ? existing.expiresAt instanceof Date
      ? existing.expiresAt
      : new Date(existing.expiresAt)
    : null;
  const existingStart = existing?.startsAt
    ? existing.startsAt instanceof Date
      ? existing.startsAt
      : new Date(existing.startsAt)
    : null;
  const isActiveFuture =
    existing?.status === "active" &&
    existingExpiry !== null &&
    !Number.isNaN(existingExpiry.getTime()) &&
    existingExpiry.getTime() > ref.getTime();

  if (policy === "calendar_year") {
    const parsedCommencement = new Date(commencementDateStr);
    let targetYear =
      !Number.isNaN(parsedCommencement.getTime()) &&
      parsedCommencement.getUTCFullYear() > ref.getUTCFullYear()
        ? parsedCommencement.getUTCFullYear()
        : ref.getUTCFullYear();

    // If renewing an already-active membership before its expiry, extend into the NEXT calendar year
    if (existing?.isRenewal && isActiveFuture && existingExpiry) {
      targetYear = Math.max(targetYear, existingExpiry.getUTCFullYear()) + 1;
      const startsAt =
        existingStart && !Number.isNaN(existingStart.getTime())
          ? existingStart
          : new Date(Date.UTC(ref.getUTCFullYear(), 0, 1, 0, 0, 0));
      const expiresAt = new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59));
      return { startsAt, expiresAt };
    }

    const startsAt = new Date(Date.UTC(targetYear, 0, 1, 0, 0, 0));
    const expiresAt = new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59));
    return { startsAt, expiresAt };
  }

  // Rolling 12-month policy: if renewing while still active, preserve remaining days and add 1 year to existing expiry
  if (existing?.isRenewal && isActiveFuture && existingExpiry) {
    const startsAt =
      existingStart && !Number.isNaN(existingStart.getTime()) ? existingStart : new Date(ref);
    const expiresAt = new Date(existingExpiry);
    expiresAt.setUTCFullYear(expiresAt.getUTCFullYear() + 1);
    return { startsAt, expiresAt };
  }

  const startsAt = new Date(ref);
  const expiresAt = new Date(ref);
  expiresAt.setUTCFullYear(expiresAt.getUTCFullYear() + 1);
  return { startsAt, expiresAt };
}

export interface RenewalCountdown {
  state: "active" | "expiring_soon" | "expired" | "pending_payment" | "inactive";
  daysRemaining: number | null;
  percentElapsed: number;
  message: string;
}

export function calculateRenewalCountdown(
  membership: {
    status: string;
    startsAt: Date | string | null;
    expiresAt: Date | string | null;
  } | null,
  reminderWindowDays: number = 30,
  now: Date = new Date()
): RenewalCountdown {
  if (!membership) {
    return {
      state: "inactive",
      daysRemaining: null,
      percentElapsed: 0,
      message: "No active membership found yet.",
    };
  }
  if (membership.status === "pending_payment") {
    return {
      state: "pending_payment",
      daysRemaining: null,
      percentElapsed: 0,
      message: "Complete your membership payment to activate your one-year access.",
    };
  }
  if (membership.status === "suspended" || membership.status === "cancelled") {
    return {
      state: "inactive",
      daysRemaining: 0,
      percentElapsed: 100,
      message: `Your membership is currently ${membership.status}. Contact the Foundation team if you need help.`,
    };
  }
  if (!membership.expiresAt) {
    return {
      state: "active",
      daysRemaining: null,
      percentElapsed: 0,
      message: "Your membership is active.",
    };
  }
  const expiresAt =
    membership.expiresAt instanceof Date
      ? membership.expiresAt
      : new Date(membership.expiresAt);
  const startsAt = membership.startsAt
    ? membership.startsAt instanceof Date
      ? membership.startsAt
      : new Date(membership.startsAt)
    : new Date(expiresAt.getTime() - 365 * 24 * 60 * 60 * 1000);

  const msRemaining = expiresAt.getTime() - now.getTime();
  const daysRemaining = Math.ceil(msRemaining / (24 * 60 * 60 * 1000));
  const totalDuration = Math.max(1, expiresAt.getTime() - startsAt.getTime());
  const elapsed = Math.min(totalDuration, Math.max(0, now.getTime() - startsAt.getTime()));
  const percentElapsed = Math.round((elapsed / totalDuration) * 100);

  if (daysRemaining <= 0 || membership.status === "expired") {
    return {
      state: "expired",
      daysRemaining: 0,
      percentElapsed: 100,
      message: "Your annual membership has expired. Renew online to restore your member benefits.",
    };
  }
  if (daysRemaining <= reminderWindowDays) {
    return {
      state: "expiring_soon",
      daysRemaining,
      percentElapsed,
      message: `Renewal reminder: your membership expires in ${daysRemaining} day${daysRemaining === 1 ? "" : "s"}. Renew online now to avoid interruption.`,
    };
  }
  return {
    state: "active",
    daysRemaining,
    percentElapsed,
    message: `Your membership is active with ${daysRemaining} days remaining until renewal.`,
  };
}

export function calculateRevenueMetrics(
  verifiedPayments: Array<{ amountGhs: string | number; status: string }>,
  verifiedDonations: Array<{ amountGhs: string | number; status: string }>,
  complimentaryCount: number
) {
  // Strictly separate paid membership revenue from donations and complimentary (non-revenue) grants
  const paidMembershipRevenueGhs = verifiedPayments
    .filter((p) => p.status === "verified")
    .reduce((sum, p) => sum + Number(p.amountGhs || 0), 0);

  const verifiedDonationTotalGhs = verifiedDonations
    .filter((d) => d.status === "verified")
    .reduce((sum, d) => sum + Number(d.amountGhs || 0), 0);

  return {
    paidMembershipRevenueGhs: Number(paidMembershipRevenueGhs.toFixed(2)),
    verifiedDonationTotalGhs: Number(verifiedDonationTotalGhs.toFixed(2)),
    complimentaryGrantCount: complimentaryCount,
  };
}

export const ORGANISATION_TYPE_LABELS: Record<string, string> = {
  ghanaian_ngo: "Ghanaian NGO",
  international_ngo_ghana: "International NGO registered in Ghana",
  district_cbo: "Community-based organisation registered with district authorities",
};

export const PLATFORM_LABELS: Record<PlatformKey, string> = {
  bonjour: "Bonjour E-Learning",
  watt_eschool: "WATT E-School",
};

export const APPLICATION_COURSE_CATEGORIES = [
  "Cybersecurity",
  "Artificial Intelligence",
  "Software Development",
  "Data and Data Analytics",
  "Infrastructure and Cloud",
  "Other Professional Courses (Bonjour Platform)",
] as const;

export function formatGhs(amount: number | string): string {
  const num = Number(amount);
  if (Number.isNaN(num)) return "GHS 0.00";
  return `GHS ${num.toLocaleString("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
