/**
 * Database-backed business operations. Nothing here reads cookies or headers, so the
 * same functions are used by server actions, route handlers and integration tests.
 * Callers are responsible for authenticating the actor before calling in.
 */
import crypto from "node:crypto";
import { and, eq, getTableColumns, gt, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  affiliates,
  applications,
  auditLog,
  donations,
  memberships,
  messages,
  payments,
  platformAccess,
  rateLimits,
  sessions,
  userTokens,
  users,
  volunteers,
  type AccessStatus,
  type FundingType,
  type MembershipCategory,
  type MembershipStatus,
  type PlatformKey,
  type VerifiedVia,
  type VolunteerStatus,
} from "@/db/schema";
import { CATEGORY_LABEL } from "./content";
import { sendEmail, sendSms } from "./notify";
import { hashPassword } from "./password";
import {
  ACCESS_STATUS_HELP,
  PLATFORMS,
  canEnrolBeneficiaries,
  computePeriod,
  daysUntil,
  effectiveStatus,
  formatDate,
  formatGhs,
  isActive,
  reminderStageFor,
  VOLUNTEER_STATUS_HELP,
  validateAccessDecision,
  validateVolunteerDecision,
  type RenewalPolicy,
} from "./rules";
import { feesFrom, loadSettings, paystackConfigured } from "./settings";

export const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("hex");
export const newToken = () => crypto.randomBytes(32).toString("base64url");
export const newReference = (prefix: "MEM" | "DON") => `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/** Either the shared connection pool or an open transaction. */
type Executor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Emails, SMS and inbox notices are sent only AFTER the change they describe has been committed.
 * A notification failure is logged; it can never undo, block or repeat a payment or grant.
 */
async function afterCommit(fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    console.error("[notify] notification failed after the change was saved", e);
  }
}

const isUniqueViolation = (e: unknown) => {
  const err = e as { code?: string; cause?: { code?: string } } | null;
  return err?.code === "23505" || err?.cause?.code === "23505";
};

const { logoData: _logoData, ...affiliateBaseColumns } = getTableColumns(affiliates);
void _logoData;
/**
 * Affiliate columns WITHOUT the logo image. Logos are stored as base64 (up to ~2.7 MB each), so they
 * are only ever read by the logo route, one at a time. Every list and check uses this selection.
 */
export const affiliateInfo = { ...affiliateBaseColumns, hasLogo: sql<boolean>`${affiliates.logoData} is not null` };

/* ---------- audit + rate limiting ---------- */

export async function audit(actorUserId: number | null, action: string, entity: string, entityId: string | number | null, detail?: string, exec: Executor = db) {
  await exec.insert(auditLog).values({ actorUserId, action, entity, entityId: entityId === null ? null : String(entityId), detail: detail?.slice(0, 1000) });
}

/** Fixed-window counter stored in Postgres so limits hold across server instances. Returns false when over the limit. */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const res = await db.execute(sql`
    INSERT INTO rate_limits (key, window_start, count) VALUES (${key}, now(), 1)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) THEN 1 ELSE rate_limits.count + 1 END,
      window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) THEN now() ELSE rate_limits.window_start END
    RETURNING count`);
  return Number((res.rows[0] as { count: number }).count) <= limit;
}

/* ---------- one-time tokens (password reset + first-login invitation) ---------- */

export async function createUserToken(userId: number, purpose: "reset" | "invite", ttlHours: number): Promise<string> {
  const raw = newToken();
  await db.insert(userTokens).values({ userId, tokenHash: sha256(raw), purpose, expiresAt: new Date(Date.now() + ttlHours * 3600_000) });
  return raw;
}

export async function findValidToken(raw: string) {
  const [row] = await db
    .select({ id: userTokens.id, userId: userTokens.userId, purpose: userTokens.purpose, email: users.email, name: users.name })
    .from(userTokens)
    .innerJoin(users, eq(users.id, userTokens.userId))
    .where(and(eq(userTokens.tokenHash, sha256(raw)), isNull(userTokens.usedAt), gt(userTokens.expiresAt, new Date())))
    .limit(1);
  return row ?? null;
}

/** Single-use: the token is claimed atomically, every other token and session for the user is revoked. */
export async function setPasswordWithToken(raw: string, password: string): Promise<boolean> {
  const hash = await hashPassword(password);
  const now = new Date();
  const claimed = await db
    .update(userTokens)
    .set({ usedAt: now })
    .where(and(eq(userTokens.tokenHash, sha256(raw)), isNull(userTokens.usedAt), gt(userTokens.expiresAt, now)))
    .returning();
  if (!claimed.length) return false;
  const userId = claimed[0].userId;
  await db.update(users).set({ passwordHash: hash }).where(eq(users.id, userId));
  await db.update(userTokens).set({ usedAt: now }).where(and(eq(userTokens.userId, userId), isNull(userTokens.usedAt)));
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await audit(userId, claimed[0].purpose === "invite" ? "account.invite_accepted" : "account.password_reset", "user", userId);
  return true;
}

/* ---------- messaging ---------- */

/** Writes to the member's on-site inbox, emails a copy, and texts only when the member has consented. */
export async function notifyMember(userId: number, subject: string, body: string, smsText?: string) {
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u) return;
  const smsStatus = smsText && u.smsConsent ? await sendSms(u.phone, smsText) : null;
  await db.insert(messages).values({ userId, direction: "to_member", subject, body, smsStatus });
  await sendEmail(u.email, subject, body);
}

export async function sendAdminMessage(opts: { adminId: number; userIds: number[]; subject: string; body: string; alsoSms: boolean }) {
  const summary = { delivered: 0, sms: {} as Record<string, number> };
  for (const userId of opts.userIds) {
    const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!u) continue;
    let smsStatus: string | null = null;
    if (opts.alsoSms) {
      smsStatus = u.smsConsent ? await sendSms(u.phone, `Nana Bene I Foundation: ${opts.subject}. Sign in to your Member-Dashboard to read the full message.`) : "no_consent";
      summary.sms[smsStatus] = (summary.sms[smsStatus] ?? 0) + 1;
    }
    await db.insert(messages).values({ userId, direction: "to_member", subject: opts.subject, body: opts.body, senderUserId: opts.adminId, smsStatus });
    await sendEmail(u.email, "You have a new message from Nana Bene I Foundation", `Hello ${u.name},\n\nThe Foundation has sent you a message: "${opts.subject}".\n\nSign in to your Member-Dashboard to read it.`);
    summary.delivered += 1;
  }
  await audit(opts.adminId, "message.sent", "message", null, `"${opts.subject}" to ${summary.delivered} member(s)${opts.alsoSms ? `; SMS: ${JSON.stringify(summary.sms)}` : ""}`);
  return summary;
}

export async function messageAdmin(userId: number, subject: string, body: string) {
  await db.insert(messages).values({ userId, direction: "to_admin", subject, body, senderUserId: userId });
  if (process.env.ADMIN_NOTIFY_EMAIL) {
    await sendEmail(process.env.ADMIN_NOTIFY_EMAIL, "New member message on the Foundation website", `A member has sent a message: "${subject}".\n\nSign in to the Admin-Dashboard → Messages to read and reply.`);
  }
}

/* ---------- memberships ---------- */

export async function getMembership(userId: number, category: MembershipCategory) {
  const [row] = await db.select().from(memberships).where(and(eq(memberships.userId, userId), eq(memberships.category, category))).limit(1);
  return row ?? null;
}

export async function ensureMembership(userId: number, category: MembershipCategory, affiliateId: number | null = null) {
  const existing = await getMembership(userId, category);
  if (existing) return existing;
  const [created] = await db
    .insert(memberships)
    .values({ userId, category, affiliateId, fundingType: category === "beneficiary" ? "affiliate_funded" : "paid" })
    .returning();
  return created;
}

/** Starts or extends a term using the renewal policy in settings. */
export async function activateMembership(membershipId: number, fundingType: FundingType, opts: { reason?: string | null; now?: Date; keepSuspension?: boolean } = {}, exec: Executor = db) {
  const [m] = await exec.select().from(memberships).where(eq(memberships.id, membershipId)).limit(1).for("update");
  if (!m) throw new Error("Membership not found");
  const st = await loadSettings();
  const now = opts.now ?? new Date();
  const currentlyActive = effectiveStatus(m, now) === "active";
  // A payment that lands after an administrator suspended or cancelled the membership records the
  // paid term but does not silently overturn that decision.
  const held = !!opts.keepSuspension && (m.status === "suspended" || m.status === "cancelled");
  const period = computePeriod({ policy: st.renewal_policy as RenewalPolicy, commencement: st.commencement_date, now, currentExpiry: currentlyActive ? m.expiresAt : null });
  const [updated] = await exec
    .update(memberships)
    .set({
      status: held ? m.status : "active",
      fundingType,
      startsAt: currentlyActive && m.startsAt ? m.startsAt : period.startsAt,
      expiresAt: period.expiresAt,
      grantReason: opts.reason ?? null,
      reminderStage: null,
      updatedAt: now,
    })
    .where(eq(memberships.id, membershipId))
    .returning();
  return updated;
}

export async function setMembershipStatus(opts: { adminId: number; membershipId: number; status: MembershipStatus }): Promise<Result> {
  const [m] = await db.select().from(memberships).where(eq(memberships.id, opts.membershipId)).limit(1);
  if (!m) return { ok: false, error: "Membership not found." };
  if (!["active", "suspended", "cancelled"].includes(opts.status)) return { ok: false, error: "Choose active, suspended or cancelled." };
  if (opts.status === "active" && (!m.expiresAt || m.expiresAt.getTime() < Date.now())) {
    return { ok: false, error: "This membership has no unexpired term to reinstate. A new term needs a verified payment or a complimentary grant." };
  }
  await db.update(memberships).set({ status: opts.status, updatedAt: new Date() }).where(eq(memberships.id, m.id));
  await audit(opts.adminId, "membership.status_changed", "membership", m.id, `${m.status} → ${opts.status}`);
  await notifyMember(m.userId, `Your ${CATEGORY_LABEL[m.category]} membership is now ${opts.status}`, `The Foundation has updated your ${CATEGORY_LABEL[m.category]} membership status to "${opts.status}". If you have questions, send us a message from your Member-Dashboard.`);
  return { ok: true };
}

/**
 * Complimentary / sponsored grant. Activates the membership WITHOUT creating a payment row,
 * so it can never be counted as revenue. Always audited with the reason.
 */
export async function grantComplimentary(opts: { adminId: number; email: string; category: MembershipCategory; fundingType: "complimentary" | "sponsored"; reason: string }): Promise<Result<{ membershipId: number }>> {
  const reason = opts.reason.trim();
  if (reason.length < 5) return { ok: false, error: "Record a reason for the grant (at least 5 characters)." };
  const [user] = await db.select().from(users).where(eq(users.email, opts.email.trim().toLowerCase())).limit(1);
  if (!user) return { ok: false, error: "No account uses that email address. The person must have an account first." };
  let membership = await getMembership(user.id, opts.category);
  if (opts.category === "affiliate") {
    const [aff] = await db.select(affiliateInfo).from(affiliates).where(eq(affiliates.ownerUserId, user.id)).limit(1);
    if (!aff || aff.status !== "approved") return { ok: false, error: "Affiliate membership can only be granted to the account of an approved affiliate organisation." };
  }
  if (opts.category === "beneficiary" && !membership) {
    return { ok: false, error: "This person has not been enrolled as a beneficiary. Beneficiaries are enrolled by an approved affiliate." };
  }
  if (!membership) membership = await ensureMembership(user.id, opts.category);
  const membershipId = membership.id;
  // The grant and its audit entry are saved together, so a grant can never exist without its record.
  const updated = await db.transaction(async (tx) => {
    const row = await activateMembership(membershipId, opts.fundingType, { reason }, tx);
    await audit(opts.adminId, "membership.complimentary_granted", "membership", membershipId, `${opts.fundingType} ${opts.category} for ${user.email}. Reason: ${reason}`, tx);
    return row;
  });
  await afterCommit(() => notifyMember(user.id, `Your ${CATEGORY_LABEL[opts.category]} membership is active`, `The Foundation has granted you a ${opts.fundingType} ${CATEGORY_LABEL[opts.category]} membership, valid until ${formatDate(updated.expiresAt)}. No fee has been charged. Membership does not guarantee a scholarship or training place.`));
  return { ok: true, membershipId };
}

/* ---------- Paystack ---------- */

async function paystackInitialize(body: Record<string, unknown>): Promise<string> {
  const res = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const json = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: { authorization_url?: string } } | null;
  if (!res.ok || !json?.status || !json.data?.authorization_url) throw new Error(json?.message ?? `Paystack returned HTTP ${res.status}`);
  return json.data.authorization_url;
}

async function paystackVerify(reference: string) {
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
    signal: AbortSignal.timeout(20000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as { status?: boolean; data?: { status?: string; amount?: number; currency?: string; id?: number } } | null;
  if (!res.ok || !json?.status || !json.data) return null;
  return json.data;
}

async function channels(): Promise<string[] | undefined> {
  const list = (await loadSettings()).paystack_channels.split(",").map((c) => c.trim()).filter(Boolean);
  return list.length ? list : undefined;
}

/** Creates a pending membership payment and returns where to send the payer next. */
export async function startMembershipCheckout(opts: { payerUserId: number; payerEmail: string; membershipId: number; baseUrl: string }): Promise<Result<{ url: string; reference: string }>> {
  const [m] = await db.select().from(memberships).where(eq(memberships.id, opts.membershipId)).limit(1);
  if (!m) return { ok: false, error: "Membership not found." };
  if (m.status === "suspended" || m.status === "cancelled") return { ok: false, error: `This membership is ${m.status}. Please message the Foundation before paying.` };
  const amountPesewas = feesFrom(await loadSettings())[m.category];
  if (amountPesewas <= 0) return { ok: false, error: "The membership fee has not been configured. Please contact the Foundation." };
  const reference = newReference("MEM");
  await db.insert(payments).values({ payerUserId: opts.payerUserId, membershipId: m.id, category: m.category, amountPesewas, reference });
  const statusUrl = `/payment/${reference}`;
  if (!paystackConfigured()) return { ok: true, url: statusUrl, reference };
  try {
    const url = await paystackInitialize({
      email: opts.payerEmail,
      amount: amountPesewas,
      currency: "GHS",
      reference,
      callback_url: `${opts.baseUrl}/api/paystack/callback`,
      channels: await channels(),
      metadata: { kind: "membership", category: m.category },
    });
    return { ok: true, url, reference };
  } catch (e) {
    await db.update(payments).set({ status: "failed", note: "Checkout could not be started with the payment provider." }).where(eq(payments.reference, reference));
    console.error("[paystack] initialize failed", e);
    return { ok: true, url: statusUrl, reference };
  }
}

export async function startDonationCheckout(opts: { donorName: string | null; email: string; amountPesewas: number; baseUrl: string }): Promise<{ url: string; reference: string }> {
  const reference = newReference("DON");
  await db.insert(donations).values({ donorName: opts.donorName, email: opts.email, amountPesewas: opts.amountPesewas, reference });
  const statusUrl = `/payment/${reference}`;
  if (!paystackConfigured()) return { url: statusUrl, reference };
  try {
    const url = await paystackInitialize({
      email: opts.email,
      amount: opts.amountPesewas,
      currency: "GHS",
      reference,
      callback_url: `${opts.baseUrl}/api/paystack/callback`,
      channels: await channels(),
      metadata: { kind: "donation" },
    });
    return { url, reference };
  } catch (e) {
    await db.update(donations).set({ status: "failed", note: "Checkout could not be started with the payment provider." }).where(eq(donations.reference, reference));
    console.error("[paystack] initialize failed", e);
    return { url: statusUrl, reference };
  }
}

type Outcome = { outcome: "success" | "failed"; amountPesewas?: number; currency?: string; providerRef?: string; via: VerifiedVia };

/**
 * The single place a payment or donation changes state. Idempotent: a record that is
 * already successful is never processed twice, and the amount and currency reported by
 * Paystack must match what we asked for before anything is activated.
 */
export async function finalizeByReference(reference: string, r: Outcome): Promise<"success" | "failed" | "not_found"> {
  const now = new Date();
  const mismatch = (expected: number) => r.via !== "demo" && (r.amountPesewas !== expected || (r.currency ?? "").toUpperCase() !== "GHS");
  const noteFor = (bad: boolean, outcome: string, what: string) => (bad ? `The verified amount or currency did not match this ${what}.` : outcome === "failed" ? "The payment provider reported that this payment failed." : null);
  type Final = "success" | "failed" | "not_found";

  if (reference.startsWith("DON-")) {
    const done = await db.transaction(async (tx): Promise<{ result: Final; receipt?: typeof donations.$inferSelect }> => {
      // The row lock makes a webhook and a browser return arriving together take turns.
      const [d] = await tx.select().from(donations).where(eq(donations.reference, reference)).limit(1).for("update");
      if (!d) return { result: "not_found" };
      if (d.status === "success") return { result: "success" };
      const bad = r.outcome === "success" && mismatch(d.amountPesewas);
      const outcome = bad ? "failed" : r.outcome;
      await tx.update(donations).set({ status: outcome, providerRef: r.providerRef ?? null, verifiedAt: outcome === "success" ? now : null, verifiedVia: r.via, note: noteFor(bad, outcome, "donation") }).where(eq(donations.id, d.id));
      if (outcome !== "success") return { result: outcome };
      await audit(null, "donation.verified", "donation", d.id, `${formatGhs(d.amountPesewas)} via ${r.via}`, tx);
      return { result: outcome, receipt: d };
    });
    const d = done.receipt;
    if (d) await afterCommit(() => sendEmail(d.email, "Thank you for your donation", `${d.donorName ? `Dear ${d.donorName},\n\n` : ""}We have received your donation of ${formatGhs(d.amountPesewas)} (reference ${d.reference}). Donations support technology learning and training for underserved learners in Ghana.\n\nThank you.`));
    return done.result;
  }

  /**
   * Marking the payment as paid, activating the membership and writing the audit entry happen in
   * ONE transaction. If any step fails, all of it is rolled back and the payment stays pending, so
   * Paystack's retry (or the member reloading the status page) completes it. A member can never be
   * left "paid but not activated".
   */
  const done = await db.transaction(async (tx): Promise<{ result: Final; paid?: { p: typeof payments.$inferSelect; m: typeof memberships.$inferSelect } }> => {
    const [p] = await tx.select().from(payments).where(eq(payments.reference, reference)).limit(1).for("update");
    if (!p) return { result: "not_found" };
    if (p.status === "success") return { result: "success" };
    const bad = r.outcome === "success" && mismatch(p.amountPesewas);
    const outcome = bad ? "failed" : r.outcome;
    await tx.update(payments).set({ status: outcome, providerRef: r.providerRef ?? null, verifiedAt: outcome === "success" ? now : null, verifiedVia: r.via, note: noteFor(bad, outcome, "payment") }).where(eq(payments.id, p.id));
    if (outcome !== "success") return { result: outcome };
    const m = await activateMembership(p.membershipId, p.category === "beneficiary" ? "affiliate_funded" : "paid", { now, keepSuspension: true }, tx);
    await audit(p.payerUserId, "payment.verified", "payment", p.id, `${formatGhs(p.amountPesewas)} ${p.category} via ${r.via}${m.status === "active" ? "" : `; membership left ${m.status} (needs administrator review)`}`, tx);
    return { result: outcome, paid: { p, m } };
  });

  if (done.paid) {
    const { p, m } = done.paid;
    const label = CATEGORY_LABEL[p.category];
    await afterCommit(async () => {
      if (m.status !== "active") {
        await notifyMember(p.payerUserId, `Payment received: ${label} membership needs review`, `We have verified your payment of ${formatGhs(p.amountPesewas)} (reference ${p.reference}). This ${label} membership is currently ${m.status}, so it has not been reactivated automatically. Please message the Foundation from your Member-Dashboard and quote the reference.`);
        return;
      }
      await notifyMember(
        p.payerUserId,
        `Payment received: ${label} membership`,
        `We have verified your payment of ${formatGhs(p.amountPesewas)} (reference ${p.reference}) for ${label} membership. The membership is active until ${formatDate(m.expiresAt)}.\n\nMembership does not guarantee a scholarship or training place.`,
        `Nana Bene I Foundation: payment of ${formatGhs(p.amountPesewas)} received. ${label} membership active until ${formatDate(m.expiresAt)}.`,
      );
      if (m.userId !== p.payerUserId) {
        await notifyMember(m.userId, "Your beneficiary membership is active", `Your enrolling organisation has paid your beneficiary membership fee. Your membership is active until ${formatDate(m.expiresAt)}. You can now request learning-platform access from your Member-Dashboard.`);
      }
    });
  }
  return done.result;
}

/** Asks Paystack directly (server to server) what happened. The browser return on its own is never trusted. */
export async function refreshByReference(reference: string): Promise<void> {
  if (!paystackConfigured()) return;
  const table = reference.startsWith("DON-") ? donations : payments;
  const [row] = await db.select({ status: table.status }).from(table).where(eq(table.reference, reference)).limit(1);
  if (!row || row.status !== "pending") return;
  const data = await paystackVerify(reference).catch(() => null);
  if (!data) return;
  if (data.status === "success") await finalizeByReference(reference, { outcome: "success", amountPesewas: data.amount, currency: data.currency, providerRef: data.id ? String(data.id) : undefined, via: "verify" });
  else if (data.status === "failed") await finalizeByReference(reference, { outcome: "failed", providerRef: data.id ? String(data.id) : undefined, via: "verify" });
}

export async function getPaymentView(reference: string) {
  if (reference.startsWith("DON-")) {
    const [d] = await db.select().from(donations).where(eq(donations.reference, reference)).limit(1);
    return d ? { kind: "donation" as const, status: d.status, amountPesewas: d.amountPesewas, note: d.note, label: "Donation", payerUserId: null as number | null } : null;
  }
  const [p] = await db.select().from(payments).where(eq(payments.reference, reference)).limit(1);
  return p ? { kind: "membership" as const, status: p.status, amountPesewas: p.amountPesewas, note: p.note, label: `${CATEGORY_LABEL[p.category]} membership fee`, payerUserId: p.payerUserId as number | null } : null;
}

/* ---------- learning-platform access (one record per user per platform) ---------- */

export async function requestAccess(userId: number, platform: PlatformKey, memberNote: string | null): Promise<Result> {
  if (!PLATFORMS.some((p) => p.key === platform)) return { ok: false, error: "Unknown learning platform." };
  const mine = await db.select().from(memberships).where(eq(memberships.userId, userId));
  if (!mine.some((m) => isActive(m))) return { ok: false, error: "You need an active membership before requesting learning-platform access." };
  const [existing] = await db.select().from(platformAccess).where(and(eq(platformAccess.userId, userId), eq(platformAccess.platform, platform))).limit(1);
  if (existing && existing.status !== "rejected") return { ok: false, error: `You already have a request for this platform (status: ${existing.status}).` };
  if (existing) {
    await db.update(platformAccess).set({ status: "pending", memberNote, requestedAt: new Date(), decidedAt: null, decidedBy: null }).where(eq(platformAccess.id, existing.id));
  } else {
    await db.insert(platformAccess).values({ userId, platform, memberNote });
  }
  await audit(userId, "access.requested", "platform_access", `${userId}:${platform}`);
  return { ok: true };
}

/** Updates exactly one (user, platform) record. Other platforms for the same user are never touched. */
export async function decideAccess(opts: { adminId: number; accessId: number; status: AccessStatus; adminNotes: string | null; providerAccountRef: string | null; providerConfirmed: boolean }): Promise<Result> {
  const [row] = await db.select().from(platformAccess).where(eq(platformAccess.id, opts.accessId)).limit(1);
  if (!row) return { ok: false, error: "Access request not found." };
  const providerAccountRef = opts.providerAccountRef?.trim() || row.providerAccountRef;
  const problem = validateAccessDecision(opts.status, { providerConfirmed: opts.providerConfirmed, providerAccountRef });
  if (problem) return { ok: false, error: problem };
  const now = new Date();
  await db
    .update(platformAccess)
    .set({ status: opts.status, adminNotes: opts.adminNotes?.trim() || null, providerAccountRef: providerAccountRef ?? null, providerConfirmedAt: opts.status === "confirmed" ? (row.providerConfirmedAt ?? now) : null, decidedAt: now, decidedBy: opts.adminId })
    .where(eq(platformAccess.id, row.id));
  const name = PLATFORMS.find((p) => p.key === row.platform)?.name ?? row.platform;
  await audit(opts.adminId, "access.decided", "platform_access", row.id, `${name}: ${row.status} → ${opts.status}`);
  if (row.status !== opts.status) {
    await notifyMember(row.userId, `${name}: access status is now "${opts.status}"`, `${ACCESS_STATUS_HELP[opts.status]}\n\nThis update applies to ${name} only. Course availability and access terms are controlled by the provider.`, `Nana Bene I Foundation: your ${name} access status is now ${opts.status}. Sign in to your Member-Dashboard for details.`);
  }
  return { ok: true };
}

/* ---------- affiliates + beneficiaries ---------- */

export async function reviewAffiliate(opts: { adminId: number; affiliateId: number; decision: "approved" | "rejected"; note: string | null }): Promise<Result> {
  const [aff] = await db.select(affiliateInfo).from(affiliates).where(eq(affiliates.id, opts.affiliateId)).limit(1);
  if (!aff) return { ok: false, error: "Affiliate application not found." };
  await db.update(affiliates).set({ status: opts.decision, reviewNote: opts.note?.trim() || null, reviewedAt: new Date(), reviewedBy: opts.adminId }).where(eq(affiliates.id, aff.id));
  await audit(opts.adminId, `affiliate.${opts.decision}`, "affiliate", aff.id, aff.orgName);
  if (opts.decision === "approved") {
    await ensureMembership(aff.ownerUserId, "affiliate");
    await notifyMember(aff.ownerUserId, "Your affiliate application has been approved", `${aff.orgName} has been approved as an affiliate. To activate your affiliate membership, sign in and pay the annual affiliate fee from your Affiliate-Dashboard. You can enrol eligible beneficiaries once the membership is active.`, "Nana Bene I Foundation: your affiliate application has been approved. Sign in to activate your membership.");
  } else {
    await notifyMember(aff.ownerUserId, "Update on your affiliate application", `The Foundation has reviewed the application for ${aff.orgName} and was not able to approve it at this time.${opts.note?.trim() ? `\n\nNote from the Foundation: ${opts.note.trim()}` : ""}\n\nYou can reply from your Member-Dashboard if you have questions.`);
  }
  return { ok: true };
}

/**
 * Affiliate-led enrolment. Enforced on the server: the affiliate must be approved AND hold
 * an active affiliate membership. The learner receives a one-time link to choose their own
 * password; no password is ever generated, shown or emailed.
 */
export async function enrolBeneficiary(opts: { ownerUserId: number; name: string; email: string; phone: string; baseUrl: string }): Promise<Result<{ inviteUrl: string; userId: number; emailStatus: string }>> {
  const [aff] = await db.select(affiliateInfo).from(affiliates).where(eq(affiliates.ownerUserId, opts.ownerUserId)).limit(1);
  const affMembership = aff ? await getMembership(opts.ownerUserId, "affiliate") : null;
  const gate = canEnrolBeneficiaries(aff, affMembership);
  if (!gate.allowed || !aff) return { ok: false, error: gate.reason };
  const email = opts.email.trim().toLowerCase();
  const duplicate = "An account already uses this email address, so a second account was not created. Ask the learner to sign in or reset their password, or message the Foundation to link the existing account.";
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) return { ok: false, error: duplicate };

  const token = newToken();
  let user: typeof users.$inferSelect;
  try {
    // One transaction: there is never an account without its membership, or without a way to set a password.
    user = await db.transaction(async (tx) => {
      const [created] = await tx.insert(users).values({ name: opts.name.trim(), email, phone: opts.phone.trim() }).returning();
      await tx.insert(memberships).values({ userId: created.id, category: "beneficiary", fundingType: "affiliate_funded", affiliateId: aff.id });
      await tx.insert(userTokens).values({ userId: created.id, tokenHash: sha256(token), purpose: "invite", expiresAt: new Date(Date.now() + 7 * 24 * 3600_000) });
      await audit(opts.ownerUserId, "beneficiary.enrolled", "user", created.id, `by ${aff.orgName}`, tx);
      return created;
    });
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, error: duplicate };
    throw e;
  }
  const inviteUrl = `${opts.baseUrl}/reset-password/${token}`;
  const emailStatus = await sendEmail(
    email,
    "Set up your Nana Bene I Foundation account",
    `Hello ${user.name},\n\n${aff.orgName} has enrolled you as a beneficiary member of Nana Bene I Foundation.\n\nChoose your own password using this one-time link (valid for 7 days):\n${inviteUrl}\n\nEnrolment does not guarantee a scholarship or training place.`,
    { sensitive: true },
  );
  return { ok: true, inviteUrl, userId: user.id, emailStatus };
}

/* ---------- volunteers ---------- */

export type VolunteerReferee = { name: string; organisation: string; phone: string; email: string | null };

/** The Foundation's Volunteer Application Form, sections A to G. The applicant's name, telephone and email are on their account. */
export type VolunteerInput = {
  dateOfBirth: string;
  gender: string;
  nationality: string;
  address: string;
  region: string;
  district: string;
  community: string;
  whatsapp: string | null;
  qualification: string;
  institution: string | null;
  course: string | null;
  completionYear: number | null;
  professionalQualification: string | null;
  occupation: string;
  employer: string | null;
  yearsExperience: number;
  previousExperience: string | null;
  expertise: string[];
  motivation: string;
  assignments: string[];
  serviceAreas: string[];
  preferredRegion: string;
  availability: string[];
  digitalSkills: Record<string, string>;
  references: [VolunteerReferee, VolunteerReferee];
  signatureName: string;
};

/**
 * Records a volunteer application for Foundation review. It never creates a membership or a
 * payment. The caller must already have checked the applicant's age and collected the declaration.
 */
export async function submitVolunteerApplication(userId: number, input: VolunteerInput): Promise<Result<{ volunteerId: number }>> {
  if ((await loadSettings()).volunteer_open !== "true") return { ok: false, error: "The Foundation is not accepting volunteer applications at the moment. Please contact us if you would like to help." };
  const now = new Date();
  const [first, second] = input.references;
  const values = {
    dateOfBirth: input.dateOfBirth, gender: input.gender, nationality: input.nationality, address: input.address, region: input.region, district: input.district, community: input.community, whatsapp: input.whatsapp,
    qualification: input.qualification, institution: input.institution, course: input.course, completionYear: input.completionYear, professionalQualification: input.professionalQualification,
    occupation: input.occupation, employer: input.employer, yearsExperience: input.yearsExperience, previousExperience: input.previousExperience, expertise: input.expertise.join("; "),
    motivation: input.motivation, areas: input.assignments.join("; "), serviceAreas: input.serviceAreas.join("; "), preferredRegion: input.preferredRegion, availability: input.availability.join("; "),
    digitalSkills: Object.entries(input.digitalSkills).map(([skill, level]) => `${skill}: ${level}`).join("; "),
    ref1Name: first.name, ref1Org: first.organisation, ref1Phone: first.phone, ref1Email: first.email,
    ref2Name: second.name, ref2Org: second.organisation, ref2Phone: second.phone, ref2Email: second.email,
    signatureName: input.signatureName, consentAt: now,
  };
  const already = "You have already applied to volunteer. You can follow your application in your dashboard.";
  const [existing] = await db.select().from(volunteers).where(eq(volunteers.userId, userId)).limit(1);
  let volunteerId: number;
  if (existing) {
    if (existing.status === "declined") return { ok: false, error: "Your earlier volunteer application was not successful. Please message the Foundation from your dashboard before applying again." };
    if (existing.status !== "inactive") return { ok: false, error: already };
    // Applying again after withdrawing: a fresh review, so earlier checks are not carried over.
    await db.update(volunteers).set({ ...values, status: "pending", referencesCheckedAt: null, safeguardingBriefedAt: null, reviewedAt: null, reviewedBy: null, updatedAt: now }).where(eq(volunteers.id, existing.id));
    volunteerId = existing.id;
  } else {
    try {
      const [row] = await db.insert(volunteers).values({ userId, ...values }).returning({ id: volunteers.id });
      volunteerId = row.id;
    } catch (e) {
      if (isUniqueViolation(e)) return { ok: false, error: already };
      throw e;
    }
  }
  await audit(userId, "volunteer.applied", "volunteer", volunteerId, values.areas);
  await afterCommit(() => notifyMember(userId, "We have received your volunteer application", "Thank you for applying to the Volunteer Recruitment and Community Development Programme. The Foundation reviews every application and may contact you and your referees. You can follow your application and send us messages from your dashboard.\n\nSubmitting an application does not automatically guarantee appointment. Volunteering is separate from membership and from scholarship applications."));
  return { ok: true, volunteerId };
}

export async function reviewVolunteer(opts: { adminId: number; volunteerId: number; status: VolunteerStatus; adminNotes: string | null; referencesChecked: boolean; safeguardingBriefed: boolean }): Promise<Result> {
  const [v] = await db.select().from(volunteers).where(eq(volunteers.id, opts.volunteerId)).limit(1);
  if (!v) return { ok: false, error: "Volunteer application not found." };
  const requireChecks = (await loadSettings()).volunteer_require_checks === "true";
  const problem = validateVolunteerDecision(opts.status, opts, requireChecks);
  if (problem) return { ok: false, error: problem };
  const now = new Date();
  await db
    .update(volunteers)
    .set({
      status: opts.status,
      adminNotes: opts.adminNotes?.trim() || null,
      referencesCheckedAt: opts.referencesChecked ? (v.referencesCheckedAt ?? now) : null,
      safeguardingBriefedAt: opts.safeguardingBriefed ? (v.safeguardingBriefedAt ?? now) : null,
      reviewedAt: now,
      reviewedBy: opts.adminId,
      updatedAt: now,
    })
    .where(eq(volunteers.id, v.id));
  await audit(opts.adminId, "volunteer.reviewed", "volunteer", v.id, `${v.status} → ${opts.status}; references checked: ${opts.referencesChecked ? "yes" : "no"}; safeguarding requirements met: ${opts.safeguardingBriefed ? "yes" : "no"}`);
  if (v.status !== opts.status) {
    await afterCommit(() => notifyMember(v.userId, `Your volunteer application: ${opts.status}`, `${VOLUNTEER_STATUS_HELP[opts.status]}\n\nVolunteering is separate from membership and from scholarship applications.`));
  }
  return { ok: true };
}

/** A volunteer can step back at any time. Their record is kept (inactive), not deleted. */
export async function withdrawVolunteer(userId: number): Promise<Result> {
  const [v] = await db.select().from(volunteers).where(eq(volunteers.userId, userId)).limit(1);
  if (!v || v.status === "inactive" || v.status === "declined") return { ok: false, error: "There is no active volunteer application to withdraw." };
  await db.update(volunteers).set({ status: "inactive", updatedAt: new Date() }).where(eq(volunteers.id, v.id));
  await audit(userId, "volunteer.withdrawn", "volunteer", v.id, `was ${v.status}`);
  return { ok: true };
}

/* ---------- renewal reminders ---------- */

/** Safe to run as often as you like (daily is enough): each stage is sent once per membership term. */
export async function runReminders(now: Date = new Date()) {
  const st = await loadSettings();
  const reminderDays = Math.max(1, Number(st.reminder_days) || 30);
  const rows = await db.select().from(memberships).where(and(eq(memberships.status, "active"), isNotNull(memberships.expiresAt)));
  const result = { checked: rows.length, reminded: 0, expired: 0 };
  for (const m of rows) {
    const daysLeft = daysUntil(m.expiresAt!, now);
    const stage = reminderStageFor(daysLeft, reminderDays);
    if (!stage || stage === m.reminderStage) continue;
    const label = CATEGORY_LABEL[m.category];
    const how = m.category === "beneficiary" ? "Your enrolling organisation manages renewal of beneficiary memberships; please speak to them." : "Sign in to your Member-Dashboard to renew online.";
    if (stage === "expired") {
      await db.update(memberships).set({ status: "expired", reminderStage: stage, updatedAt: now }).where(eq(memberships.id, m.id));
      await notifyMember(m.userId, `Your ${label} membership has expired`, `Your ${label} membership expired on ${formatDate(m.expiresAt)}. ${how}`, `Nana Bene I Foundation: your ${label} membership has expired. ${m.category === "beneficiary" ? "Please contact your enrolling organisation." : "Sign in to renew."}`);
      result.expired += 1;
    } else {
      await db.update(memberships).set({ reminderStage: stage, updatedAt: now }).where(eq(memberships.id, m.id));
      await notifyMember(m.userId, `Your ${label} membership expires in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`, `Your ${label} membership is due to expire on ${formatDate(m.expiresAt)}. ${how}`, `Nana Bene I Foundation: your ${label} membership expires on ${formatDate(m.expiresAt)}. ${m.category === "beneficiary" ? "Please contact your enrolling organisation." : "Sign in to renew."}`);
      result.reminded += 1;
    }
    if (m.category === "beneficiary" && m.affiliateId) {
      const [aff] = await db.select(affiliateInfo).from(affiliates).where(eq(affiliates.id, m.affiliateId)).limit(1);
      const [learner] = await db.select({ name: users.name }).from(users).where(eq(users.id, m.userId)).limit(1);
      if (aff && learner) await notifyMember(aff.ownerUserId, `Beneficiary membership ${stage === "expired" ? "expired" : "due for renewal"}: ${learner.name}`, `The beneficiary membership for ${learner.name} ${stage === "expired" ? "expired" : "is due to expire"} on ${formatDate(m.expiresAt)}. You can renew it from your Affiliate-Dashboard.`);
    }
  }
  await audit(null, "reminders.run", "membership", null, JSON.stringify(result));
  return result;
}

/* ---------- daily housekeeping ---------- */

/**
 * Run with the daily job. Safe to repeat.
 * 1. Re-checks pending payments with Paystack, so a payment is still completed when both the
 *    webhook and the browser return were missed.
 * 2. Closes checkouts that were never completed, so "pending" means something in reports.
 *    (A late, genuine confirmation from Paystack still turns one of these into a success.)
 * 3. Deletes expired sessions, spent one-time links and old rate-limit counters.
 */
export async function runMaintenance(now: Date = new Date()) {
  const minutes = (n: number) => new Date(now.getTime() - n * 60_000);
  let rechecked = 0;
  if (paystackConfigured()) {
    const open = [
      ...(await db.select({ reference: payments.reference }).from(payments).where(and(eq(payments.status, "pending"), lt(payments.createdAt, minutes(10)))).limit(100)),
      ...(await db.select({ reference: donations.reference }).from(donations).where(and(eq(donations.status, "pending"), lt(donations.createdAt, minutes(10)))).limit(100)),
    ];
    for (const row of open) {
      await refreshByReference(row.reference).catch((e) => console.error("[maintenance] could not re-check", row.reference, e));
      rechecked += 1;
    }
  }
  const stale = { status: "failed" as const, note: "The checkout was not completed within 48 hours." };
  const closedPayments = await db.update(payments).set(stale).where(and(eq(payments.status, "pending"), lt(payments.createdAt, minutes(48 * 60)))).returning({ id: payments.id });
  const closedDonations = await db.update(donations).set(stale).where(and(eq(donations.status, "pending"), lt(donations.createdAt, minutes(48 * 60)))).returning({ id: donations.id });
  const oldSessions = await db.delete(sessions).where(lt(sessions.expiresAt, now)).returning({ id: sessions.id });
  const oldTokens = await db.delete(userTokens).where(or(lt(userTokens.expiresAt, minutes(7 * 24 * 60)), and(isNotNull(userTokens.usedAt), lt(userTokens.usedAt, minutes(7 * 24 * 60))))).returning({ id: userTokens.id });
  const oldLimits = await db.delete(rateLimits).where(lt(rateLimits.windowStart, minutes(24 * 60))).returning({ key: rateLimits.key });
  return { rechecked, closedCheckouts: closedPayments.length + closedDonations.length, expiredSessions: oldSessions.length, oldLinks: oldTokens.length, oldCounters: oldLimits.length };
}

/* ---------- admin overview ---------- */

export async function overviewMetrics() {
  const now = new Date();
  const live = (category: MembershipCategory) => and(eq(memberships.category, category), eq(memberships.status, "active"), or(isNull(memberships.expiresAt), gt(memberships.expiresAt, now)));
  const [activeBronze, activeAffiliates, activeBeneficiaries, beneficiaries, pendingAffiliates, pendingApplications, pendingPayments, verifiedPayments, pendingDonations, verifiedDonations, expired, suspended, pendingAccess, nonRevenue, unreadFromMembers] = await Promise.all([
    db.$count(memberships, live("bronze")),
    db.$count(memberships, live("affiliate")),
    db.$count(memberships, live("beneficiary")),
    db.$count(memberships, eq(memberships.category, "beneficiary")),
    db.$count(affiliates, eq(affiliates.status, "pending")),
    db.$count(applications, eq(applications.status, "pending")),
    db.$count(payments, eq(payments.status, "pending")),
    db.$count(payments, eq(payments.status, "success")),
    db.$count(donations, eq(donations.status, "pending")),
    db.$count(donations, eq(donations.status, "success")),
    db.$count(memberships, or(eq(memberships.status, "expired"), and(eq(memberships.status, "active"), lt(memberships.expiresAt, now)))),
    db.$count(memberships, eq(memberships.status, "suspended")),
    db.$count(platformAccess, eq(platformAccess.status, "pending")),
    db.$count(memberships, and(eq(memberships.status, "active"), or(eq(memberships.fundingType, "complimentary"), eq(memberships.fundingType, "sponsored")))),
    db.$count(messages, and(eq(messages.direction, "to_admin"), isNull(messages.readAt))),
  ]);
  const [{ total: revenue }] = await db.select({ total: sql<string>`coalesce(sum(${payments.amountPesewas}), 0)` }).from(payments).where(eq(payments.status, "success"));
  const [{ total: donated }] = await db.select({ total: sql<string>`coalesce(sum(${donations.amountPesewas}), 0)` }).from(donations).where(eq(donations.status, "success"));
  const [pendingVolunteers, approvedVolunteers] = await Promise.all([db.$count(volunteers, eq(volunteers.status, "pending")), db.$count(volunteers, eq(volunteers.status, "approved"))]);
  return {
    pendingVolunteers, approvedVolunteers,
    activeBronze, activeAffiliates, activeBeneficiaries, beneficiaries, pendingAffiliates, pendingApplications, pendingPayments, verifiedPayments,
    pendingDonations, verifiedDonations, expired, suspended, pendingAccess, nonRevenue, unreadFromMembers,
    membershipRevenuePesewas: Number(revenue),
    donationTotalPesewas: Number(donated),
  };
}
