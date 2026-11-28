/**
 * Pure business rules. No database, no framework imports, so every rule here
 * can be unit-tested directly (see tests/rules.test.ts).
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export type RenewalPolicy = "calendar_year" | "anniversary";

export const PLATFORMS = [
  { key: "bonjour", name: "Bonjour e-learning", urlSetting: "bonjour_url" },
  { key: "watt_eschool", name: "WATT E-School", urlSetting: "watt_eschool_url" },
] as const;
export type PlatformKeyRule = (typeof PLATFORMS)[number]["key"];

export const ACCESS_STATUSES = ["pending", "approved", "submitted", "confirmed", "rejected", "suspended"] as const;
export type AccessStatusRule = (typeof ACCESS_STATUSES)[number];

export const ACCESS_STATUS_HELP: Record<AccessStatusRule, string> = {
  pending: "Your request is waiting for the Foundation to review it.",
  approved: "The Foundation has approved your request. Your details have not been sent to the provider yet.",
  submitted: "Your details have been sent to the provider. We are waiting for the provider to confirm your account.",
  confirmed: "The provider has confirmed your account exists. You can open the platform.",
  rejected: "This request was not approved. You can message the Foundation for details.",
  suspended: "Access is suspended. Please message the Foundation.",
};

/* ---------- money ---------- */

/** Parses "60", "60.5" or "1,000.00" into pesewas. Returns null when the text is not a valid amount. */
export function toPesewas(input: string | null | undefined): number | null {
  const cleaned = (input ?? "").trim().replace(/,/g, "");
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

export function formatGhs(pesewas: number): string {
  return `GHS ${(pesewas / 100).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function validateDonationAmount(input: string, minPesewas: number, maxPesewas: number): { pesewas: number } | { error: string } {
  const pesewas = toPesewas(input);
  if (pesewas === null) return { error: "Enter an amount in Ghana cedis, for example 50 or 50.00." };
  if (pesewas < minPesewas) return { error: `The minimum donation is ${formatGhs(minPesewas)}.` };
  if (pesewas > maxPesewas) return { error: `The maximum online donation is ${formatGhs(maxPesewas)}.` };
  return { pesewas };
}

/* ---------- membership periods ---------- */

export function parseCommencement(value: string): [number, number] {
  const m = /^(\d{2})-(\d{2})$/.exec(value);
  if (!m) return [1, 1];
  const mm = Number(m[1]);
  const dd = Number(m[2]);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return [1, 1];
  return [mm, dd];
}

/**
 * Works out the term a payment or grant made at `now` covers.
 * - anniversary: one year from today, or one year added to an unexpired term.
 * - calendar_year: until the day before the next commencement date (default 1 January),
 *   or the whole following membership year when renewing an unexpired term.
 * All dates are UTC, which is also Ghana time.
 */
export function computePeriod(opts: { policy: RenewalPolicy; commencement: string; now: Date; currentExpiry?: Date | null }): { startsAt: Date; expiresAt: Date } {
  const { policy, commencement, now, currentExpiry } = opts;
  const renewingEarly = !!currentExpiry && currentExpiry.getTime() > now.getTime();
  if (policy === "anniversary") {
    const start = renewingEarly ? currentExpiry! : now;
    const end = new Date(start.getTime());
    end.setUTCFullYear(end.getUTCFullYear() + 1);
    return { startsAt: start, expiresAt: end };
  }
  const [mm, dd] = parseCommencement(commencement);
  const base = renewingEarly ? new Date(currentExpiry!.getTime() + 1000) : now;
  let boundary = Date.UTC(base.getUTCFullYear(), mm - 1, dd);
  if (boundary > base.getTime()) boundary = Date.UTC(base.getUTCFullYear() - 1, mm - 1, dd);
  const nextBoundary = Date.UTC(new Date(boundary).getUTCFullYear() + 1, mm - 1, dd);
  return { startsAt: renewingEarly ? new Date(boundary) : now, expiresAt: new Date(nextBoundary - 1000) };
}

export function formatDate(d: Date | null | undefined): string {
  if (!d) return "—";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export function formatDateTime(d: Date | null | undefined): string {
  if (!d) return "—";
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} GMT`;
}

export function describePolicy(policy: RenewalPolicy, commencement: string): string {
  if (policy === "anniversary") return "Membership begins on the day your payment is verified and runs for one year from that date.";
  const [mm, dd] = parseCommencement(commencement);
  const start = new Date(Date.UTC(2024, mm - 1, dd));
  const end = new Date(start.getTime() - 86400000);
  const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  return `The membership year starts on ${fmt(start)} and ends on ${fmt(end)}. A membership paid part-way through the year runs until the end of that membership year.`;
}

type MembershipLike = { status: string; expiresAt: Date | null };

/** A membership stored as "active" stops counting as active the moment its expiry date passes. */
export function effectiveStatus(m: MembershipLike, now: Date = new Date()): string {
  if (m.status === "active" && m.expiresAt && m.expiresAt.getTime() < now.getTime()) return "expired";
  return m.status;
}

export function isActive(m: MembershipLike | null | undefined, now: Date = new Date()): boolean {
  return !!m && effectiveStatus(m, now) === "active";
}

export function daysUntil(expiry: Date, now: Date = new Date()): number {
  return Math.ceil((expiry.getTime() - now.getTime()) / 86400000);
}

/** Which reminder (if any) is due. Stages only move forward, so each is sent once per term. */
export function reminderStageFor(daysLeft: number, reminderDays: number): string | null {
  if (daysLeft <= 0) return "expired";
  const stages = Array.from(new Set([1, 7, Math.max(1, reminderDays)])).sort((a, b) => a - b);
  for (const d of stages) if (daysLeft <= d) return `d${d}`;
  return null;
}

/* ---------- permissions ---------- */

export function dashboardLinksFor(user: { role: string; affiliateId: number | null }): { label: string; href: string }[] {
  if (user.role === "admin") return [{ label: "Admin-Dashboard", href: "/admin" }];
  const links = [{ label: "Member-Dashboard", href: "/dashboard" }];
  if (user.affiliateId) links.push({ label: "Affiliate-Dashboard", href: "/dashboard/affiliate" });
  return links;
}

export function canEnrolBeneficiaries(affiliate: { status: string } | null | undefined, membership: MembershipLike | null | undefined, now: Date = new Date()): { allowed: boolean; reason: string } {
  if (!affiliate) return { allowed: false, reason: "No affiliate organisation is linked to this account." };
  if (affiliate.status === "pending") return { allowed: false, reason: "Your affiliate application is still being reviewed. You can enrol beneficiaries once it is approved and your affiliate membership is active." };
  if (affiliate.status === "rejected") return { allowed: false, reason: "Your affiliate application was not approved, so beneficiaries cannot be enrolled. Please message the Foundation if you have questions." };
  if (affiliate.status !== "approved") return { allowed: false, reason: "Your affiliate application has not been approved." };
  if (!membership) return { allowed: false, reason: "Your organisation is approved. Pay the annual affiliate fee to activate your membership before enrolling beneficiaries." };
  const status = effectiveStatus(membership, now);
  if (status === "expired") return { allowed: false, reason: "Your affiliate membership has expired. Renew it to enrol beneficiaries." };
  if (status !== "active") return { allowed: false, reason: status === "pending" ? "Your organisation is approved. Pay the annual affiliate fee to activate your membership before enrolling beneficiaries." : `Your affiliate membership is ${status}. Beneficiaries cannot be enrolled until it is active.` };
  return { allowed: true, reason: "" };
}

export function directoryVisible(affiliate: { status: string; directoryConsent: boolean }, membership: MembershipLike | null | undefined, now: Date = new Date()): boolean {
  return affiliate.directoryConsent && affiliate.status === "approved" && isActive(membership, now);
}

/** The Foundation may only mark a provider account "confirmed" once the provider itself has confirmed it. */
export function validateAccessDecision(next: string, evidence: { providerConfirmed: boolean; providerAccountRef?: string | null }): string | null {
  if (!(ACCESS_STATUSES as readonly string[]).includes(next)) return "Choose a valid access status.";
  if (next === "confirmed" && (!evidence.providerConfirmed || !evidence.providerAccountRef?.trim())) {
    return "To mark an account as confirmed, record the learner's provider account reference and tick the box stating that the provider has confirmed the account exists.";
  }
  return null;
}

export function canOpenPlatform(access: { status: string } | null | undefined): boolean {
  return access?.status === "confirmed";
}

/* ---------- volunteers ---------- */

export const VOLUNTEER_STATUSES = ["pending", "reviewing", "approved", "declined", "inactive"] as const;
export type VolunteerStatusRule = (typeof VOLUNTEER_STATUSES)[number];

export const VOLUNTEER_STATUS_HELP: Record<VolunteerStatusRule, string> = {
  pending: "Your application is waiting for the Foundation to review it.",
  reviewing: "The Foundation is reviewing your application and may contact you or your referees.",
  approved: "Your application has been successful. The Foundation will contact you about training and your placement.",
  declined: "The Foundation is not able to offer you a volunteer placement at this time. You can message the Foundation if you have questions.",
  inactive: "Your volunteer application is not active. You can apply again whenever you like.",
};

/** Whole years of age on a given day, from a YYYY-MM-DD date of birth. Null when it is not a real past date. */
export function ageOn(dateOfBirth: string, today: Date = new Date()): number | null {
  const born = new Date(`${dateOfBirth}T00:00:00Z`);
  if (Number.isNaN(born.getTime()) || born.toISOString().slice(0, 10) !== dateOfBirth || born.getTime() > today.getTime()) return null;
  let age = today.getUTCFullYear() - born.getUTCFullYear();
  const months = today.getUTCMonth() - born.getUTCMonth();
  if (months < 0 || (months === 0 && today.getUTCDate() < born.getUTCDate())) age -= 1;
  return age;
}

/**
 * Safeguarding rule. Volunteers are placed in communities and schools, so it applies to every
 * volunteer: with checks switched on (the default), nobody is approved until both references have
 * been checked and the Foundation's safeguarding requirements have been met. Enforced on the server.
 */
export function validateVolunteerDecision(next: string, checks: { referencesChecked: boolean; safeguardingBriefed: boolean }, requireChecks: boolean): string | null {
  if (!(VOLUNTEER_STATUSES as readonly string[]).includes(next)) return "Choose a valid status.";
  if (next !== "approved" || !requireChecks) return null;
  if (!checks.referencesChecked) return "Before approving, confirm that both of this applicant's references have been checked.";
  if (!checks.safeguardingBriefed) return "Before approving, confirm that this applicant has met the Foundation's safeguarding requirements.";
  return null;
}

/* ---------- payments ---------- */

/** Paystack signs webhooks with HMAC-SHA512 of the raw body using the secret key. */
export function verifyPaystackSignature(rawBody: string, signature: string | null | undefined, secret: string | undefined): boolean {
  if (!signature || !secret) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature.trim().toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Membership revenue counts verified membership payments only: never donations or complimentary grants. */
export function summariseMoney(payments: { status: string; amountPesewas: number }[], donations: { status: string; amountPesewas: number }[]) {
  const sum = (rows: { status: string; amountPesewas: number }[]) => rows.filter((r) => r.status === "success").reduce((t, r) => t + r.amountPesewas, 0);
  return { membershipRevenuePesewas: sum(payments), donationTotalPesewas: sum(donations) };
}

/* ---------- misc ---------- */

/** Ghana numbers: "024 323 9497" -> "233243239497". Returns null when it cannot be a phone number. */
export function normalizeGhPhone(input: string | null | undefined): string | null {
  const digits = (input ?? "").replace(/[^\d]/g, "");
  if (digits.length === 10 && digits.startsWith("0")) return `233${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("233")) return digits;
  if (digits.length === 9) return `233${digits}`;
  if (digits.length >= 10 && digits.length <= 15) return digits;
  return null;
}

/** Only same-site dashboard paths are accepted as a post-login destination. */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\") || next.includes("://")) return null;
  return /^\/(dashboard|admin)(\/|\?|$)/.test(next) ? next : null;
}

export function renderTemplate(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (whole, key: string) => vars[key] ?? whole);
}

export function passwordProblem(password: string): string | null {
  if (password.length < 8) return "Use at least 8 characters.";
  if (password.length > 128) return "Use 128 characters or fewer.";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Include at least one letter and one number.";
  return null;
}
