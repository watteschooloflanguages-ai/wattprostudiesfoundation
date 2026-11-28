import fs from "node:fs";
import path from "node:path";
import { and, eq, gte, inArray, like } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";
import { db, pool } from "@/db";
import { affiliates, auditLog, memberships, messages, outbox, payments, platformAccess, sessions, users } from "@/db/schema";
import { lockAccounts, removeSampleAccounts, unlockAccounts } from "@/lib/bootstrap";
import { hashPassword, verifyPassword } from "@/lib/password";
import * as settingsModule from "@/lib/settings";
import { affiliateInfo, ensureMembership, finalizeByReference, getMembership, runMaintenance, setMembershipStatus, startMembershipCheckout } from "@/lib/services";

delete process.env.PAYSTACK_SECRET_KEY;
delete process.env.SMTP_HOST;
const tag = `a${Date.now().toString(36)}`;
const ids: number[] = [];
const started = new Date(Date.now() - 2000);

afterAll(async () => {
  if (ids.length) {
    await db.delete(messages).where(inArray(messages.userId, ids));
    await db.delete(platformAccess).where(inArray(platformAccess.userId, ids));
    await db.delete(payments).where(inArray(payments.payerUserId, ids));
    await db.delete(memberships).where(inArray(memberships.userId, ids));
    await db.delete(affiliates).where(inArray(affiliates.ownerUserId, ids));
    await db.delete(sessions).where(inArray(sessions.userId, ids));
    await db.delete(auditLog).where(inArray(auditLog.actorUserId, ids));
    await db.delete(users).where(inArray(users.id, ids));
  }
  await db.delete(outbox).where(like(outbox.recipient, `%.${tag}@test.invalid`));
  // Only the entries these tests wrote: a real "sample data removed" record is left alone.
  await db.delete(auditLog).where(and(inArray(auditLog.action, ["demo.data_removed", "demo.accounts_locked"]), gte(auditLog.createdAt, started)));
  await pool.end();
});

describe("payment finalisation is all-or-nothing", () => {
  it("a failure while activating the membership leaves the payment retryable, and the retry activates it", async () => {
    const [user] = await db.insert(users).values({ name: "Test Atomic", email: `atomic.${tag}@test.invalid` }).returning();
    ids.push(user.id);
    const membership = await ensureMembership(user.id, "bronze");
    const fee = settingsModule.feesFrom(await settingsModule.loadSettings()).bronze;
    const checkout = await startMembershipCheckout({ payerUserId: user.id, payerEmail: user.email, membershipId: membership.id, baseUrl: "http://localhost:3000" });
    if (!checkout.ok) throw new Error("checkout failed");

    // Simulate the database/settings lookup failing in the middle of processing the webhook.
    const spy = vi.spyOn(settingsModule, "loadSettings").mockRejectedValueOnce(new Error("simulated outage"));
    await expect(finalizeByReference(checkout.reference, { outcome: "success", amountPesewas: fee, currency: "GHS", via: "webhook" })).rejects.toThrow("simulated outage");
    spy.mockRestore();

    // Nothing may be half-done: the payment must NOT be recorded as paid while the membership is inactive.
    const [afterFailure] = await db.select().from(payments).where(eq(payments.reference, checkout.reference));
    expect(afterFailure.status).toBe("pending");
    expect((await getMembership(user.id, "bronze"))?.status).toBe("pending");

    // Paystack retries the webhook: this time it must go through and activate the membership.
    expect(await finalizeByReference(checkout.reference, { outcome: "success", amountPesewas: fee, currency: "GHS", via: "webhook" })).toBe("success");
    expect((await getMembership(user.id, "bronze"))?.status).toBe("active");
  });
});

async function member(name: string) {
  const [user] = await db.insert(users).values({ name: `Test ${name}`, email: `${name}.${tag}@test.invalid` }).returning();
  ids.push(user.id);
  return user;
}

describe("payments and administrator decisions", () => {
  it("a payment that arrives after an administrator suspends the membership does not lift the suspension", async () => {
    const user = await member("suspended");
    const membership = await ensureMembership(user.id, "bronze");
    const fee = settingsModule.feesFrom(await settingsModule.loadSettings()).bronze;
    const first = await startMembershipCheckout({ payerUserId: user.id, payerEmail: user.email, membershipId: membership.id, baseUrl: "http://localhost:3000" });
    if (!first.ok) throw new Error("checkout failed");
    await finalizeByReference(first.reference, { outcome: "success", amountPesewas: fee, currency: "GHS", via: "webhook" });

    // The member opens a renewal checkout, then an administrator suspends them before it completes.
    const renewal = await startMembershipCheckout({ payerUserId: user.id, payerEmail: user.email, membershipId: membership.id, baseUrl: "http://localhost:3000" });
    if (!renewal.ok) throw new Error("checkout failed");
    expect((await setMembershipStatus({ adminId: user.id, membershipId: membership.id, status: "suspended" })).ok).toBe(true);
    expect(await finalizeByReference(renewal.reference, { outcome: "success", amountPesewas: fee, currency: "GHS", via: "webhook" })).toBe("success");

    expect((await getMembership(user.id, "bronze"))?.status).toBe("suspended"); // money recorded, decision respected
    const [paid] = await db.select().from(payments).where(eq(payments.reference, renewal.reference));
    expect(paid.status).toBe("success");
    const inbox = await db.select().from(messages).where(eq(messages.userId, user.id));
    expect(inbox.some((m) => m.subject.includes("needs review"))).toBe(true);
    const log = await db.select().from(auditLog).where(eq(auditLog.actorUserId, user.id));
    expect(log.some((l) => l.action === "payment.verified" && l.detail?.includes("needs administrator review"))).toBe(true);

    // A new checkout cannot be started while suspended.
    expect((await startMembershipCheckout({ payerUserId: user.id, payerEmail: user.email, membershipId: membership.id, baseUrl: "http://localhost:3000" })).ok).toBe(false);
  });
});

describe("housekeeping", () => {
  it("closes checkouts abandoned for 48 hours, removes expired sessions, and leaves current ones alone", async () => {
    const user = await member("tidy");
    const membership = await ensureMembership(user.id, "bronze");
    const oldCheckout = await startMembershipCheckout({ payerUserId: user.id, payerEmail: user.email, membershipId: membership.id, baseUrl: "http://localhost:3000" });
    const newCheckout = await startMembershipCheckout({ payerUserId: user.id, payerEmail: user.email, membershipId: membership.id, baseUrl: "http://localhost:3000" });
    if (!oldCheckout.ok || !newCheckout.ok) throw new Error("checkout failed");
    await db.update(payments).set({ createdAt: new Date(Date.now() - 49 * 3600_000) }).where(eq(payments.reference, oldCheckout.reference));
    await db.insert(sessions).values([
      { userId: user.id, tokenHash: `expired-${tag}`, expiresAt: new Date(Date.now() - 60_000) },
      { userId: user.id, tokenHash: `current-${tag}`, expiresAt: new Date(Date.now() + 3600_000) },
    ]);

    const result = await runMaintenance();
    expect(result.closedCheckouts).toBeGreaterThanOrEqual(1);
    expect(result.expiredSessions).toBeGreaterThanOrEqual(1);

    const [closed] = await db.select().from(payments).where(eq(payments.reference, oldCheckout.reference));
    const [open] = await db.select().from(payments).where(eq(payments.reference, newCheckout.reference));
    expect(closed.status).toBe("failed");
    expect(closed.note).toMatch(/not completed/);
    expect(open.status).toBe("pending");
    expect((await db.select().from(sessions).where(eq(sessions.userId, user.id))).map((s) => s.tokenHash)).toEqual([`current-${tag}`]);

    // A genuine confirmation that arrives late still completes a closed checkout.
    const fee = settingsModule.feesFrom(await settingsModule.loadSettings()).bronze;
    expect(await finalizeByReference(oldCheckout.reference, { outcome: "success", amountPesewas: fee, currency: "GHS", via: "webhook" })).toBe("success");
    expect((await getMembership(user.id, "bronze"))?.status).toBe("active");
  });
});

describe("affiliate queries", () => {
  it("never load the logo image when listing or checking organisations", async () => {
    expect("logoData" in affiliateInfo).toBe(false);
    const user = await member("logo");
    await db.insert(affiliates).values({ ownerUserId: user.id, orgName: `Logo Org ${tag}`, orgType: "cbo", registrationNumber: "L-1", location: "Accra", orgPhone: "0300000000", logoMime: "image/png", logoData: "iVBORw0KGgo=" });
    const [row] = await db.select(affiliateInfo).from(affiliates).where(eq(affiliates.ownerUserId, user.id));
    expect(row.hasLogo).toBe(true);
    expect(row.orgName).toBe(`Logo Org ${tag}`);
    expect(Object.keys(row)).not.toContain("logoData");
  });
});

describe("demo mode switch", () => {
  const shipped = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "demo.config.json"), "utf8")) as { enabled?: boolean };

  it("is switched off in this project", () => {
    expect(shipped.enabled).toBe(false);
    expect(settingsModule.demoModeFor({}, shipped)).toBe(false);
  });

  it("is off unless switched on deliberately, and can never be on for a real deployment", () => {
    const on = { enabled: true };
    const off = { enabled: false };
    const demo = settingsModule.demoModeFor;
    expect(demo({}, off)).toBe(false);
    expect(demo({}, null)).toBe(false); // no file at all
    expect(demo({}, on)).toBe(true);
    // The file applies only while the site has no public address.
    expect(demo({ APP_URL: "https://foundation.wattprostudies.com" }, on)).toBe(false);
    // An explicit setting wins in both directions.
    expect(demo({ SEED_DEMO: "false" }, on)).toBe(false);
    expect(demo({ SEED_DEMO: "true" }, off)).toBe(true);
    expect(demo({ SEED_DEMO: "true", APP_URL: "https://staging.example.org", PAYSTACK_SECRET_KEY: "sk_test_placeholder" }, off)).toBe(true);
    // A live payment key always switches it off.
    expect(demo({ SEED_DEMO: "true", PAYSTACK_SECRET_KEY: "sk_live_placeholder" }, on)).toBe(false);
    expect(demo({ PAYSTACK_SECRET_KEY: "sk_live_placeholder" }, on)).toBe(false);
  });
});

describe("turning demo mode off", () => {
  const org = (ownerUserId: number, name: string) => ({ ownerUserId, orgName: `${name} ${tag}`, orgType: "cbo", registrationNumber: "S-1", location: "Accra", orgPhone: "0300000000", status: "approved" as const, directoryConsent: true });

  it("removes the sample accounts and everything that belongs to them, and nothing else", async () => {
    const bystander = await member("bystander"); // a real member, who must not be touched
    await ensureMembership(bystander.id, "bronze");
    const sampleMember = await member("samplemember");
    const sampleOwner = await member("sampleowner");
    const sampleLearner = await member("samplelearner");
    const membership = await ensureMembership(sampleMember.id, "bronze");
    await db.insert(platformAccess).values({ userId: sampleMember.id, platform: "bonjour" });
    await db.insert(messages).values({ userId: sampleMember.id, direction: "to_member", subject: "Sample", body: "A sample message." });
    await db.insert(sessions).values({ userId: sampleMember.id, tokenHash: `sample-${tag}`, expiresAt: new Date(Date.now() + 3600_000) });
    await db.insert(payments).values({ payerUserId: sampleMember.id, membershipId: membership.id, category: "bronze", amountPesewas: 6000, reference: `MEM-SAMPLE-${tag}`, status: "success", verifiedVia: "demo" });
    const [sampleOrg] = await db.insert(affiliates).values(org(sampleOwner.id, "Sample Org")).returning();
    await db.insert(memberships).values({ userId: sampleLearner.id, category: "beneficiary", affiliateId: sampleOrg.id });

    const emails = [sampleMember.email, sampleOwner.email, sampleLearner.email];
    expect(await removeSampleAccounts(emails)).toEqual({ removed: 3, kept: 0 });
    expect(await db.select().from(users).where(inArray(users.email, emails))).toHaveLength(0);
    expect(await db.select().from(affiliates).where(eq(affiliates.id, sampleOrg.id))).toHaveLength(0);
    expect(await db.select().from(payments).where(eq(payments.reference, `MEM-SAMPLE-${tag}`))).toHaveLength(0);
    expect(await db.select().from(platformAccess).where(eq(platformAccess.userId, sampleMember.id))).toHaveLength(0);
    expect(await db.select().from(messages).where(eq(messages.userId, sampleMember.id))).toHaveLength(0);
    expect(await db.select().from(sessions).where(eq(sessions.tokenHash, `sample-${tag}`))).toHaveLength(0);

    expect((await getMembership(bystander.id, "bronze"))?.status).toBe("pending"); // the real member is untouched
    expect(await removeSampleAccounts(emails)).toEqual({ removed: 0, kept: 0 }); // nothing left to do
    const log = await db.select().from(auditLog).where(and(eq(auditLog.action, "demo.data_removed"), gte(auditLog.createdAt, started)));
    expect(log).toHaveLength(1);
  });

  it("deletes nothing real: sample accounts with real records attached are kept, locked and unlisted", async () => {
    // A sample organisation that enrolled a real person.
    const owner = await member("keptowner");
    const realLearner = await member("reallearner");
    await db.update(users).set({ passwordHash: await hashPassword("Shared-Demo-1") }).where(eq(users.id, owner.id));
    const [keptOrg] = await db.insert(affiliates).values(org(owner.id, "Kept Org")).returning();
    await db.insert(memberships).values({ userId: realLearner.id, category: "beneficiary", affiliateId: keptOrg.id });

    expect(await removeSampleAccounts([owner.email])).toEqual({ removed: 0, kept: 1 });
    const [kept] = await db.select().from(users).where(eq(users.id, owner.id));
    expect(kept.passwordHash).toBeNull(); // nobody can sign in as the sample account
    const [unlisted] = await db.select().from(affiliates).where(eq(affiliates.id, keptOrg.id));
    expect(unlisted.directoryConsent).toBe(false); // no longer shown in the public directory
    expect(await db.select().from(memberships).where(eq(memberships.userId, realLearner.id))).toHaveLength(1);

    // A sample account with a payment that Paystack itself verified.
    const payer = await member("keptpayer");
    const paid = await ensureMembership(payer.id, "bronze");
    await db.insert(payments).values({ payerUserId: payer.id, membershipId: paid.id, category: "bronze", amountPesewas: 6000, reference: `MEM-REAL-${tag}`, status: "success", verifiedVia: "webhook" });
    expect(await removeSampleAccounts([payer.email])).toEqual({ removed: 0, kept: 1 });
    expect(await db.select().from(payments).where(eq(payments.reference, `MEM-REAL-${tag}`))).toHaveLength(1);
    expect(await db.select().from(users).where(eq(users.id, payer.id))).toHaveLength(1);
  });

  it("a kept sample account stays locked, and gets its password back only if demo mode is switched on again", async () => {
    const user = await member("demo");
    await db.update(users).set({ passwordHash: await hashPassword("Shared-Demo-1"), role: "admin" }).where(eq(users.id, user.id));
    await db.insert(sessions).values({ userId: user.id, tokenHash: `demo-${tag}`, expiresAt: new Date(Date.now() + 3600_000) });

    expect(await lockAccounts([user.email])).toBe(1);
    const [locked] = await db.select().from(users).where(eq(users.id, user.id));
    expect(locked.passwordHash).toBeNull();
    expect(await verifyPassword("Shared-Demo-1", locked.passwordHash)).toBe(false);
    expect(await db.select().from(sessions).where(eq(sessions.userId, user.id))).toHaveLength(0); // signed out everywhere
    expect(await lockAccounts([user.email])).toBe(0); // already locked: nothing to do, nothing logged twice

    expect(await unlockAccounts([user.email], "Shared-Demo-2")).toBe(1);
    const [restored] = await db.select().from(users).where(eq(users.id, user.id));
    expect(await verifyPassword("Shared-Demo-2", restored.passwordHash)).toBe(true);
  });
});
