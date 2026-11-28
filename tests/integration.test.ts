/**
 * Integration tests against the database in DATABASE_URL. Use a development or test
 * database, never production. Every row created here is tagged and removed afterwards.
 */
import { and, eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db, pool } from "@/db";
import { affiliates, auditLog, donations, memberships, messages, outbox, payments, platformAccess, rateLimits, sessions, userTokens, users } from "@/db/schema";
import { seedEssentials } from "@/lib/bootstrap";
import { verifyPassword } from "@/lib/password";
import { effectiveStatus } from "@/lib/rules";
import { createUserToken, decideAccess, enrolBeneficiary, ensureMembership, finalizeByReference, findValidToken, getMembership, grantComplimentary, overviewMetrics, rateLimit, requestAccess, reviewAffiliate, setPasswordWithToken, startDonationCheckout, startMembershipCheckout } from "@/lib/services";
import { feesFrom, loadSettings } from "@/lib/settings";

// Tests never talk to Paystack, an SMTP server or an SMS gateway.
delete process.env.PAYSTACK_SECRET_KEY;
delete process.env.SMTP_HOST;
delete process.env.SMS_API_KEY;

const tag = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const mail = (name: string) => `${name}.${tag}@test.invalid`;
const ids: number[] = [];

async function makeUser(name: string, role: "member" | "admin" = "member") {
  const [u] = await db.insert(users).values({ name: `Test ${name}`, email: mail(name), phone: "0240000000", role }).returning();
  ids.push(u.id);
  return u;
}

let admin: Awaited<ReturnType<typeof makeUser>>;

beforeAll(async () => {
  await seedEssentials();
  admin = await makeUser("admin", "admin");
});

afterAll(async () => {
  const found = await db.select({ id: users.id }).from(users).where(like(users.email, `%.${tag}@test.invalid`));
  const all = Array.from(new Set([...ids, ...found.map((f) => f.id)]));
  if (all.length) {
    await db.delete(messages).where(inArray(messages.userId, all));
    await db.delete(platformAccess).where(inArray(platformAccess.userId, all));
    await db.delete(payments).where(inArray(payments.payerUserId, all));
    await db.delete(memberships).where(inArray(memberships.userId, all));
    await db.delete(affiliates).where(inArray(affiliates.ownerUserId, all));
    await db.delete(userTokens).where(inArray(userTokens.userId, all));
    await db.delete(sessions).where(inArray(sessions.userId, all));
    await db.delete(auditLog).where(inArray(auditLog.actorUserId, all));
    await db.delete(users).where(inArray(users.id, all));
  }
  const given = await db.select({ id: donations.id }).from(donations).where(like(donations.email, `%.${tag}@test.invalid`));
  if (given.length) await db.delete(auditLog).where(and(eq(auditLog.entity, "donation"), inArray(auditLog.entityId, given.map((d) => String(d.id)))));
  await db.delete(donations).where(like(donations.email, `%.${tag}@test.invalid`));
  await db.delete(outbox).where(like(outbox.recipient, `%.${tag}@test.invalid`));
  await db.delete(rateLimits).where(like(rateLimits.key, `test:${tag}%`));
  await pool.end();
});

describe("complimentary memberships", () => {
  it("activate the membership without creating a payment or any revenue", async () => {
    const member = await makeUser("comp");
    const before = await overviewMetrics();
    const result = await grantComplimentary({ adminId: admin.id, email: member.email.toUpperCase(), category: "bronze", fundingType: "complimentary", reason: "Volunteer tutor for the 2026 cohort" });
    expect(result.ok).toBe(true);

    const m = await getMembership(member.id, "bronze");
    expect(m?.status).toBe("active");
    expect(m?.fundingType).toBe("complimentary");
    expect(m?.grantReason).toBe("Volunteer tutor for the 2026 cohort");
    expect(m?.expiresAt && m.expiresAt.getTime() > Date.now()).toBe(true);

    expect(await db.select().from(payments).where(eq(payments.payerUserId, member.id))).toHaveLength(0);
    const after = await overviewMetrics();
    expect(after.membershipRevenuePesewas).toBe(before.membershipRevenuePesewas);
    expect(after.verifiedPayments).toBe(before.verifiedPayments);
    expect(after.nonRevenue).toBe(before.nonRevenue + 1);
    expect(after.activeBronze).toBe(before.activeBronze + 1);

    const log = await db.select().from(auditLog).where(eq(auditLog.actorUserId, admin.id));
    expect(log.some((l) => l.action === "membership.complimentary_granted" && l.detail?.includes("Volunteer tutor"))).toBe(true);
  });

  it("need a reason and an existing account", async () => {
    const member = await makeUser("comp2");
    expect((await grantComplimentary({ adminId: admin.id, email: member.email, category: "bronze", fundingType: "sponsored", reason: " " })).ok).toBe(false);
    expect((await grantComplimentary({ adminId: admin.id, email: mail("nobody"), category: "bronze", fundingType: "sponsored", reason: "A good reason" })).ok).toBe(false);
    expect(await getMembership(member.id, "bronze")).toBeNull();
  });
});

describe("learning-platform access", () => {
  it("is decided per platform: approving Bonjour never approves WATT E-School", async () => {
    const member = await makeUser("access");
    expect((await requestAccess(member.id, "bonjour", null)).ok).toBe(false); // no active membership yet
    await grantComplimentary({ adminId: admin.id, email: member.email, category: "bronze", fundingType: "sponsored", reason: "Test sponsor" });
    expect((await requestAccess(member.id, "bonjour", "Excel courses")).ok).toBe(true);
    expect((await requestAccess(member.id, "watt_eschool", null)).ok).toBe(true);
    expect((await requestAccess(member.id, "bonjour", null)).ok).toBe(false); // duplicate request

    const rows = await db.select().from(platformAccess).where(eq(platformAccess.userId, member.id));
    expect(rows).toHaveLength(2);
    const bonjour = rows.find((r) => r.platform === "bonjour")!;
    const watt = rows.find((r) => r.platform === "watt_eschool")!;

    const base = { adminId: admin.id, adminNotes: null, providerAccountRef: null, providerConfirmed: false };
    expect((await decideAccess({ ...base, accessId: bonjour.id, status: "approved" })).ok).toBe(true);
    // "Confirmed" is refused until the provider has confirmed the account and a reference is recorded.
    expect((await decideAccess({ ...base, accessId: bonjour.id, status: "confirmed" })).ok).toBe(false);
    expect((await decideAccess({ ...base, accessId: bonjour.id, status: "confirmed", providerConfirmed: true, providerAccountRef: member.email })).ok).toBe(true);

    const [bonjourNow] = await db.select().from(platformAccess).where(eq(platformAccess.id, bonjour.id));
    const [wattNow] = await db.select().from(platformAccess).where(eq(platformAccess.id, watt.id));
    expect(bonjourNow.status).toBe("confirmed");
    expect(bonjourNow.providerConfirmedAt).not.toBeNull();
    expect(wattNow.status).toBe("pending");
    expect(wattNow.decidedAt).toBeNull();
    expect(wattNow.providerAccountRef).toBeNull();

    // And the other way round: suspending WATT E-School leaves Bonjour confirmed.
    expect((await decideAccess({ ...base, accessId: watt.id, status: "suspended" })).ok).toBe(true);
    const [bonjourAfter] = await db.select().from(platformAccess).where(eq(platformAccess.id, bonjour.id));
    expect(bonjourAfter.status).toBe("confirmed");
  });
});

describe("affiliate beneficiary enrolment", () => {
  it("is blocked until the affiliate is approved and its membership is active", async () => {
    const owner = await makeUser("org");
    const [aff] = await db.insert(affiliates).values({ ownerUserId: owner.id, orgName: `Test Org ${tag}`, orgType: "cbo", registrationNumber: "T-1", location: "Accra", orgPhone: "0300000000" }).returning();
    const learner = { ownerUserId: owner.id, name: "Test Learner", email: mail("learner"), phone: "0240000009", baseUrl: "http://localhost:3000" };

    const pending = await enrolBeneficiary(learner);
    expect(pending.ok).toBe(false);

    await reviewAffiliate({ adminId: admin.id, affiliateId: aff.id, decision: "approved", note: null });
    const approvedUnpaid = await enrolBeneficiary(learner);
    expect(approvedUnpaid.ok).toBe(false); // approved, but the affiliate membership is not active yet
    expect(await db.select().from(users).where(eq(users.email, learner.email))).toHaveLength(0);

    await grantComplimentary({ adminId: admin.id, email: owner.email, category: "affiliate", fundingType: "complimentary", reason: "Test activation" });
    const enrolled = await enrolBeneficiary(learner);
    expect(enrolled.ok).toBe(true);
    if (!enrolled.ok) return;

    const [created] = await db.select().from(users).where(eq(users.email, learner.email));
    expect(created.passwordHash).toBeNull(); // no password is ever generated for the learner
    const bm = await getMembership(created.id, "beneficiary");
    expect(bm?.status).toBe("pending");
    expect(bm?.affiliateId).toBe(aff.id);

    // The same email cannot be enrolled twice.
    expect((await enrolBeneficiary(learner)).ok).toBe(false);

    // The learner sets their own password with the one-time link; the link then stops working.
    const token = enrolled.inviteUrl.split("/").pop()!;
    expect((await findValidToken(token))?.purpose).toBe("invite");
    expect(await setPasswordWithToken(token, "Learning2026")).toBe(true);
    expect(await setPasswordWithToken(token, "Another2026")).toBe(false);
    const [withPassword] = await db.select().from(users).where(eq(users.id, created.id));
    expect(await verifyPassword("Learning2026", withPassword.passwordHash)).toBe(true);

    // The affiliate pays the beneficiary fee; verified payment activates the learner's membership.
    const checkout = await startMembershipCheckout({ payerUserId: owner.id, payerEmail: owner.email, membershipId: bm!.id, baseUrl: "http://localhost:3000" });
    expect(checkout.ok).toBe(true);
    if (!checkout.ok) return;
    const fee = feesFrom(await loadSettings()).beneficiary;
    expect(await finalizeByReference(checkout.reference, { outcome: "success", amountPesewas: fee, currency: "GHS", via: "webhook" })).toBe("success");
    const active = await getMembership(created.id, "beneficiary");
    expect(active && effectiveStatus(active)).toBe("active");
    expect(active?.fundingType).toBe("affiliate_funded");

    // A rejected affiliate can no longer enrol anyone.
    await reviewAffiliate({ adminId: admin.id, affiliateId: aff.id, decision: "rejected", note: "Test" });
    expect((await enrolBeneficiary({ ...learner, email: mail("learner2") })).ok).toBe(false);
  });
});

describe("payments", () => {
  it("activate a membership only when the verified amount and currency match, exactly once", async () => {
    const member = await makeUser("payer");
    const membership = await ensureMembership(member.id, "bronze");
    const fee = feesFrom(await loadSettings()).bronze;

    const first = await startMembershipCheckout({ payerUserId: member.id, payerEmail: member.email, membershipId: membership.id, baseUrl: "http://localhost:3000" });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.url).toBe(`/payment/${first.reference}`); // no Paystack key: stays on our pending page

    // Wrong amount, then wrong currency: both are rejected and nothing is activated.
    expect(await finalizeByReference(first.reference, { outcome: "success", amountPesewas: fee - 1, currency: "GHS", via: "webhook" })).toBe("failed");
    expect((await getMembership(member.id, "bronze"))?.status).toBe("pending");

    const second = await startMembershipCheckout({ payerUserId: member.id, payerEmail: member.email, membershipId: membership.id, baseUrl: "http://localhost:3000" });
    if (!second.ok) return;
    expect(await finalizeByReference(second.reference, { outcome: "success", amountPesewas: fee, currency: "NGN", via: "verify" })).toBe("failed");

    const before = await overviewMetrics();
    const third = await startMembershipCheckout({ payerUserId: member.id, payerEmail: member.email, membershipId: membership.id, baseUrl: "http://localhost:3000" });
    if (!third.ok) return;
    expect(await finalizeByReference(third.reference, { outcome: "success", amountPesewas: fee, currency: "GHS", providerRef: "12345", via: "webhook" })).toBe("success");
    const activated = await getMembership(member.id, "bronze");
    expect(activated?.status).toBe("active");
    expect(activated?.fundingType).toBe("paid");
    const expiry = activated!.expiresAt!.getTime();

    // The webhook and the browser return can both arrive: the second one must change nothing.
    expect(await finalizeByReference(third.reference, { outcome: "success", amountPesewas: fee, currency: "GHS", via: "verify" })).toBe("success");
    expect(await finalizeByReference(third.reference, { outcome: "failed", via: "verify" })).toBe("success");
    expect((await getMembership(member.id, "bronze"))!.expiresAt!.getTime()).toBe(expiry);

    const after = await overviewMetrics();
    expect(after.membershipRevenuePesewas).toBe(before.membershipRevenuePesewas + fee);
    expect(after.donationTotalPesewas).toBe(before.donationTotalPesewas);
    expect(await finalizeByReference("MEM-DOES-NOT-EXIST", { outcome: "success", amountPesewas: fee, currency: "GHS", via: "webhook" })).toBe("not_found");

    const inbox = await db.select().from(messages).where(eq(messages.userId, member.id));
    expect(inbox.filter((m) => m.subject.startsWith("Payment received"))).toHaveLength(1);
  });

  it("record donations separately from membership revenue", async () => {
    const before = await overviewMetrics();
    const checkout = await startDonationCheckout({ donorName: null, email: mail("donor"), amountPesewas: 2500, baseUrl: "http://localhost:3000" });
    expect(checkout.reference.startsWith("DON-")).toBe(true);
    expect((await overviewMetrics()).pendingDonations).toBe(before.pendingDonations + 1);

    expect(await finalizeByReference(checkout.reference, { outcome: "success", amountPesewas: 2500, currency: "GHS", via: "webhook" })).toBe("success");
    const after = await overviewMetrics();
    expect(after.donationTotalPesewas).toBe(before.donationTotalPesewas + 2500);
    expect(after.membershipRevenuePesewas).toBe(before.membershipRevenuePesewas);
    expect(after.verifiedPayments).toBe(before.verifiedPayments);
    expect(await db.select().from(payments).where(eq(payments.reference, checkout.reference))).toHaveLength(0);

    const failed = await startDonationCheckout({ donorName: "Test Donor", email: mail("donor"), amountPesewas: 1000, baseUrl: "http://localhost:3000" });
    expect(await finalizeByReference(failed.reference, { outcome: "failed", via: "verify" })).toBe("failed");
    expect((await overviewMetrics()).donationTotalPesewas).toBe(after.donationTotalPesewas);
  });
});

describe("account security", () => {
  it("password reset links work once and revoke existing sessions", async () => {
    const member = await makeUser("reset");
    await db.insert(sessions).values({ userId: member.id, tokenHash: `test-${tag}`, expiresAt: new Date(Date.now() + 3600_000) });
    const token = await createUserToken(member.id, "reset", 2);
    expect(await findValidToken("not-the-token")).toBeNull();
    expect(await setPasswordWithToken(token, "Learning2026")).toBe(true);
    expect(await findValidToken(token)).toBeNull();
    expect(await db.select().from(sessions).where(eq(sessions.userId, member.id))).toHaveLength(0);
    const [stored] = await db.select().from(userTokens).where(eq(userTokens.userId, member.id));
    expect(stored.tokenHash).not.toBe(token); // only a hash of the token is stored
  });

  it("rate limiting blocks once the limit is passed", async () => {
    const key = `test:${tag}:login`;
    expect(await rateLimit(key, 3, 600)).toBe(true);
    expect(await rateLimit(key, 3, 600)).toBe(true);
    expect(await rateLimit(key, 3, 600)).toBe(true);
    expect(await rateLimit(key, 3, 600)).toBe(false);
  });
});
