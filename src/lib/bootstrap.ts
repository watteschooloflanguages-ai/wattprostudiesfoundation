/**
 * Idempotent start-up setup, safe to run on every start. It INSERTS missing rows (default settings,
 * starter FAQs, application options, volunteer assignments, the first administrator, optional demo
 * accounts) and never deletes the Foundation's data. The only changes to existing rows are the one-time,
 * marker-guarded volunteer-programme switch in seedVolunteering(), and the sample (demo) accounts:
 * created while demo mode is on, removed while it is off (see removeSampleAccounts).
 */
import { and, eq, inArray, isNotNull, isNull, notInArray, or } from "drizzle-orm";
import { db } from "@/db";
import { affiliates, applicationOptions, auditLog, faqs, memberships, messages, payments, platformAccess, sessions, settings, userTokens, users, volunteerRoles, volunteers } from "@/db/schema";
import { CONTACT } from "./content";
import { hashPassword } from "./password";
import { SETTING_DEFAULTS, demoPassword, isDemoMode } from "./settings";

const PENDING = `The Foundation is confirming this information before publishing it here. If you need an answer now, please contact us at ${CONTACT.email}.`;

/** `legacy` is the previous website's wording, stored for administrators to review. It is never shown publicly. */
const FAQ_SEED: { q: string; a: string; confirm?: boolean; legacy?: string }[] = [
  { q: "What is Nana Bene 1st IT Foundation?", a: "Nana Bene I Foundation works to widen access to education, technology skills, training and opportunity in Ghana, especially for girls, young people, persons with disabilities and other underserved learners." },
  { q: "What types of projects does the Foundation do?", a: "Our work centres on widening access to IT learning: scholarship and training applications, membership that supports this mission, and learning access through our training partner's platforms. Programme details can change, so please contact us to confirm what is currently available.", confirm: true, legacy: "Nana Beneh 1st. IT Foundation projects may be grouped into three areas: 1. Providing IT Careers Training Sponsorship for Ghanaian youth especially girls and Persons With Disabilities Especially Physically Challenged 2. Building of IT Training Hubs in underprivileged communities 3. Supplying of IT Training logistics: Computers and accessories, Projectors." },
  { q: "What does “Nana Beneh 1st.” stand for?", a: PENDING, confirm: true, legacy: "Nana Beneh 1st. is the stool name of the founder of the foundation. He hails from Atuna in the Jaman South Municipality in the Bono region of the Republic of Ghana." },
  { q: "Who started the Foundation, and when?", a: PENDING, confirm: true, legacy: "Nana Beneh 1st. IT Foundation was founded in December 2025 by WATT Fiedin Adams in response to the needs of IT Careers Training for less-privileged especially girl-child and the Persons With Disabilities especially the Physically Challenged individuals." },
  { q: "How is the Foundation funded?", a: PENDING, confirm: true, legacy: "Nana Beneh 1st. IT Foundation receives a majority of its funding from individuals, foundations, corporations, churches. Such private funding accounts for 80% of the operating budget, with the rest coming from multilateral agencies and district and municipal assemblies." },
  { q: "Is the Foundation a non-governmental organisation?", a: PENDING, confirm: true, legacy: "Nana Bene 1st. IT Foundation is not formally affiliated with any government, denomination, foundation or corporation, though it maintains positive working relationships with all of these. Because of this independent status, it does meet the standard definition of a non-governmental organization." },
  { q: "How does the Foundation support Ghanaian youth and persons with disabilities?", a: "By working to reduce financial barriers to IT education and practical training, and by supporting learning, mentorship and career development in fields such as cybersecurity, artificial intelligence, software development, data analytics, and infrastructure and cloud. Applications are reviewed, and submitting an application does not guarantee a place." },
  { q: "What share of donations supports learners directly?", a: PENDING, confirm: true, legacy: "In this 3-years cohorts 80% of total funds that will be raised will be distributed into IT Career Training that directly benefit Underprivileged Youth and Persons With Disabilities." },
  { q: "How much is the membership subscription fee?", a: "The current annual fees are {{bronze_fee}} for Bronze membership, {{affiliate_fee}} for Affiliate membership, and {{beneficiary_fee}} per person per year for beneficiaries enrolled by an affiliate. Fees can change; the amount shown at checkout is the amount you pay." },
  { q: "When does membership begin and end?", a: "Memberships run for one year. {{membership_period}} You can renew online from your Member-Dashboard, and we send reminders before your membership expires." },
  { q: "What membership plans are available?", a: "There are three paths: Bronze Membership for individuals, Affiliate Membership for eligible NGOs and community organisations, and Beneficiary Membership for learners enrolled by an approved affiliate. Learners do not self-register as beneficiaries." },
  { q: "How do I subscribe to Bronze membership?", a: "Open Join Membership, choose Bronze Membership, create your account and pay the annual fee through our secure checkout. Membership does not guarantee a scholarship or training place." },
  { q: "How do I register for Affiliate membership?", a: "Open Join Membership, choose Affiliate Membership and submit your organisation's details. The Foundation reviews every application. Once approved, pay the annual affiliate fee to activate your membership and enrol eligible beneficiaries." },
  { q: "Can I cancel my membership?", a: "You can ask to cancel at any time by sending a message from your Member-Dashboard or contacting the Foundation. Please ask the Foundation about refund terms before you pay if this matters to you.", confirm: true, legacy: "Yes. You can cancel your membership at any time in the year." },
  { q: "How do I apply for a scholarship or training place?", a: "Complete the form on the Application page. The Foundation reviews applications and will contact you about next steps. The form does not collect payment, and submitting an application does not guarantee a scholarship or training place." },
  { q: "Still have questions?", a: `Email ${CONTACT.email}, call ${CONTACT.phone}, or use the WhatsApp button on this site. Members can also message the Foundation from the Member-Dashboard.` },
];

const OPTION_SEED = [
  "Staff personnel — free",
  "GHS 300.00 — 5 courses + free certificates",
  "GHS 500.00 — 7 courses + free certificates",
  "GHS 800.00 — 16 courses + free certificates",
  "GHS 300.00 — 6 months of STU training courses",
];

/** The eight volunteer assignments on the Foundation's Volunteer Application Form (section D). */
const FOUNDATION_ASSIGNMENTS = ["Community Mobilization", "Membership Recruitment", "Beneficiary Recruitment", "Digital Education Promotion", "School and Institutional Engagement", "Corporate Partnership Development", "Project Management", "Monitoring and Evaluation"];

/** Placeholder roles suggested before the Foundation supplied its programme document. */
const SUGGESTED_ROLES_V1 = ["IT training support", "Mentoring and career guidance", "Accessibility and inclusion support", "Community and school outreach", "Fundraising and partnerships", "Communications and administration"];

const VOLUNTEER_FAQ_QUESTION = "How can I volunteer with the Foundation?";
const VOLUNTEER_FAQ_V1 = "Open the Our Volunteers page, tell us how you would like to help and create a free account. The Foundation reviews every registration and may contact you and your referee. Volunteer roles are unpaid and registering does not guarantee a role. Volunteering is separate from membership and from scholarship applications.";
const VOLUNTEER_FAQ_ANSWER = "Open the Our Volunteers page, read about the Volunteer Recruitment and Community Development Programme and complete the Volunteer Application Form. Applicants must possess a college degree or demonstrate equivalent professional experience, and give two professional or academic references. The Foundation reviews every application; submitting one does not automatically guarantee appointment.";

async function seedVolunteering() {
  // Added once, so an administrator who edits or unpublishes the question never sees it come back.
  const faqMarker = await db.insert(settings).values({ key: "seeded:volunteer_faq", value: "done" }).onConflictDoNothing().returning({ key: settings.key });
  if (faqMarker.length && (await db.$count(faqs)) > 0) {
    await db.insert(faqs).values({ question: VOLUNTEER_FAQ_QUESTION, answer: VOLUNTEER_FAQ_ANSWER, sortOrder: 155 });
  }

  /*
   * One-time switch to the Foundation's own programme document. This is the only place start-up
   * changes existing rows, and it touches nothing an administrator has edited:
   *  - placeholder roles are hidden (not deleted), and only if nobody confirmed them;
   *  - the Foundation's eight assignments are added as confirmed;
   *  - the placeholder FAQ answer is replaced only if it is still word for word as first seeded.
   */
  const marker = await db.insert(settings).values({ key: "seeded:volunteer_programme_v2", value: "done" }).onConflictDoNothing().returning({ key: settings.key });
  if (!marker.length) return;
  await db.update(volunteerRoles).set({ active: false }).where(and(inArray(volunteerRoles.label, SUGGESTED_ROLES_V1), eq(volunteerRoles.confirmed, false)));
  const existing = new Set((await db.select({ label: volunteerRoles.label }).from(volunteerRoles)).map((r) => r.label));
  const missing = FOUNDATION_ASSIGNMENTS.filter((label) => !existing.has(label));
  if (missing.length) await db.insert(volunteerRoles).values(missing.map((label) => ({ label, description: "", sortOrder: (FOUNDATION_ASSIGNMENTS.indexOf(label) + 1) * 10, active: true, confirmed: true })));
  await db.update(faqs).set({ answer: VOLUNTEER_FAQ_ANSWER, needsConfirmation: false, updatedAt: new Date() }).where(and(eq(faqs.question, VOLUNTEER_FAQ_QUESTION), eq(faqs.answer, VOLUNTEER_FAQ_V1)));
}

async function seedDefaults() {
  await db.insert(settings).values(Object.entries(SETTING_DEFAULTS).map(([key, value]) => ({ key, value }))).onConflictDoNothing();
  if ((await db.$count(faqs)) === 0) {
    await db.insert(faqs).values(FAQ_SEED.map((f, i) => ({ question: f.q, answer: f.a, sortOrder: (i + 1) * 10, needsConfirmation: !!f.confirm, legacyAnswer: f.legacy ?? null })));
  }
  if ((await db.$count(applicationOptions)) === 0) {
    await db.insert(applicationOptions).values(OPTION_SEED.map((label, i) => ({ label, sortOrder: (i + 1) * 10 })));
  }
}

async function ensureUser(email: string, name: string, password: string, extra: Partial<typeof users.$inferInsert> = {}) {
  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) return { user: existing, created: false };
  const [user] = await db.insert(users).values({ name, email, passwordHash: await hashPassword(password), ...extra }).returning();
  return { user, created: true };
}

/** First administrator from ADMIN_EMAIL / ADMIN_PASSWORD. Only created when no account uses that email. */
async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) await ensureUser(email, process.env.ADMIN_NAME ?? "Foundation Administrator", password, { role: "admin" });
}

export const DEMO_ACCOUNTS = [
  { role: "Administrator", email: "admin@demo.test" },
  { role: "Bronze member", email: "member@demo.test" },
  { role: "Approved affiliate", email: "affiliate@demo.test" },
  { role: "Affiliate awaiting review", email: "pending-org@demo.test" },
];

const DEMO_EMAILS = [...DEMO_ACCOUNTS.map((a) => a.email), "learner@demo.test"];

/**
 * Removes the ability to sign in to the given accounts: clears their passwords and ends their
 * sessions. Used on every start while demo mode is off, so switching demo mode off really does
 * shut the demo administrator (whose password is known) out. Returns how many were locked.
 */
export async function lockAccounts(emails: string[]): Promise<number> {
  if (!emails.length) return 0;
  const locked = await db.update(users).set({ passwordHash: null }).where(and(inArray(users.email, emails), isNotNull(users.passwordHash))).returning({ id: users.id });
  if (!locked.length) return 0;
  await db.delete(sessions).where(inArray(sessions.userId, locked.map((u) => u.id)));
  await db.insert(auditLog).values({ action: "demo.accounts_locked", entity: "user", detail: `${locked.length} demo account(s) can no longer sign in because demo mode is off.` });
  return locked.length;
}

/** Gives locked demo accounts the current demo password again when demo mode is switched back on. */
export async function unlockAccounts(emails: string[], password: string): Promise<number> {
  if (!emails.length) return 0;
  const locked = await db.select({ id: users.id }).from(users).where(and(inArray(users.email, emails), isNull(users.passwordHash)));
  for (const u of locked) await db.update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, u.id));
  return locked.length;
}

/**
 * Demo mode is off: the sample accounts and everything that belongs to them are removed, so that no
 * sample organisation is listed publicly and no sample record is counted in the administrator's
 * figures. Only the addresses passed in (the fixed list of sample accounts) are ever touched.
 *
 * Nothing real is deleted. If a sample account has a payment that Paystack verified, or a sample
 * organisation has enrolled a real person, all the sample accounts are kept instead: locked, so
 * nobody can sign in, and taken out of the public directory.
 */
export async function removeSampleAccounts(emails: string[]): Promise<{ removed: number; kept: number }> {
  const nothing = { removed: 0, kept: 0 };
  if (!emails.length) return nothing;
  const ids = (await db.select({ id: users.id }).from(users).where(inArray(users.email, emails))).map((u) => u.id);
  if (!ids.length) return nothing;
  const orgIds = (await db.select({ id: affiliates.id }).from(affiliates).where(inArray(affiliates.ownerUserId, ids))).map((a) => a.id);
  const membershipIds = (await db.select({ id: memberships.id }).from(memberships).where(inArray(memberships.userId, ids))).map((m) => m.id);
  const theirPayments = membershipIds.length ? or(inArray(payments.payerUserId, ids), inArray(payments.membershipId, membershipIds)) : inArray(payments.payerUserId, ids);

  const realPayments = await db.$count(payments, and(theirPayments, inArray(payments.verifiedVia, ["verify", "webhook"])));
  const realPeople = orgIds.length ? await db.$count(memberships, and(inArray(memberships.affiliateId, orgIds), notInArray(memberships.userId, ids))) : 0;
  if (realPayments > 0 || realPeople > 0) {
    await lockAccounts(emails);
    if (orgIds.length) await db.update(affiliates).set({ directoryConsent: false }).where(and(inArray(affiliates.id, orgIds), eq(affiliates.directoryConsent, true)));
    return { removed: 0, kept: ids.length };
  }

  // All or nothing, in the order the records depend on each other.
  await db.transaction(async (tx) => {
    await tx.delete(messages).where(inArray(messages.userId, ids));
    await tx.delete(platformAccess).where(inArray(platformAccess.userId, ids));
    await tx.delete(volunteers).where(inArray(volunteers.userId, ids));
    await tx.delete(payments).where(theirPayments);
    await tx.delete(memberships).where(inArray(memberships.userId, ids));
    await tx.delete(affiliates).where(inArray(affiliates.ownerUserId, ids));
    await tx.delete(userTokens).where(inArray(userTokens.userId, ids));
    await tx.delete(sessions).where(inArray(sessions.userId, ids));
    await tx.delete(users).where(inArray(users.id, ids));
    await tx.insert(auditLog).values({ action: "demo.data_removed", entity: "user", detail: `${ids.length} sample account(s) and their records were removed because demo mode is off.` });
  });
  return { removed: ids.length, kept: 0 };
}

/** Sample data for demonstrations only. No payment rows are invented: sample memberships are complimentary. */
async function seedDemo() {
  if (!isDemoMode()) {
    const result = await removeSampleAccounts(DEMO_EMAILS);
    if (result.removed) console.warn(`[bootstrap] Demo mode is off: ${result.removed} sample account(s) and their records were removed.`);
    if (result.kept) console.warn(`[bootstrap] Demo mode is off, but ${result.kept} sample account(s) have real records attached. They were kept, locked and taken out of the public directory.`);
    return;
  }
  const password = demoPassword();
  if (!password) {
    await lockAccounts(DEMO_EMAILS);
    console.warn("[bootstrap] Demo mode is on but no sample password is configured, so the sample accounts cannot sign in.");
    return;
  }
  await unlockAccounts(DEMO_EMAILS, password);
  const yearEnd = new Date(Date.UTC(new Date().getUTCFullYear() + 1, 0, 1) - 1000);
  const term = { status: "active" as const, fundingType: "complimentary" as const, startsAt: new Date(), expiresAt: yearEnd, grantReason: "Demo account" };

  await ensureUser("admin@demo.test", "Demo Administrator", password, { role: "admin", username: "demo-admin" });

  const member = await ensureUser("member@demo.test", "Ama Demo", password, { phone: "0240000001", username: "demo-member" });
  if (member.created) {
    await db.insert(memberships).values({ userId: member.user.id, category: "bronze", ...term });
    await db.insert(platformAccess).values([
      { userId: member.user.id, platform: "bonjour", status: "confirmed", providerAccountRef: "member@demo.test", providerConfirmedAt: new Date(), decidedAt: new Date(), adminNotes: "Demo record" },
      { userId: member.user.id, platform: "watt_eschool", status: "pending" },
    ]);
    await db.insert(messages).values({ userId: member.user.id, direction: "to_member", subject: "Welcome to Nana Bene I Foundation", body: "Thank you for joining. This inbox is where the Foundation sends renewal reminders, payment confirmations and learning-access updates. You can reply using “Message the Foundation”." });
  }

  const org = await ensureUser("affiliate@demo.test", "Kofi Demo", password, { phone: "0240000002" });
  if (org.created) {
    const [aff] = await db.insert(affiliates).values({ ownerUserId: org.user.id, orgName: "Demo Community Learning Organisation", orgType: "cbo", registrationNumber: "DEMO-0001", location: "Accra", orgPhone: "0240000002", directoryConsent: true, status: "approved", reviewedAt: new Date(), reviewNote: "Demo record" }).returning();
    await db.insert(memberships).values({ userId: org.user.id, category: "affiliate", ...term });
    const learner = await ensureUser("learner@demo.test", "Esi Demo", password, { phone: "0240000003" });
    if (learner.created) await db.insert(memberships).values({ userId: learner.user.id, category: "beneficiary", affiliateId: aff.id, status: "pending", fundingType: "affiliate_funded" });
  }

  const pending = await ensureUser("pending-org@demo.test", "Yaw Demo", password, { phone: "0240000004" });
  if (pending.created) {
    await db.insert(affiliates).values({ ownerUserId: pending.user.id, orgName: "Demo Youth Skills Network", orgType: "ghanaian_ngo", registrationNumber: "DEMO-0002", location: "Kumasi", orgPhone: "0240000004", directoryConsent: false });
  }
}

/**
 * Default settings, starter FAQs, application options and volunteer roles. Insert-only.
 * Tests call this instead of ensureBootstrapped() so that running the test suite never
 * creates, locks or unlocks the demo accounts in the database it is pointed at.
 */
export async function seedEssentials() {
  await seedDefaults();
  await seedVolunteering();
}

const globalForBoot = globalThis as typeof globalThis & { __nbfBoot?: Promise<void> };

export function ensureBootstrapped(): Promise<void> {
  if (!globalForBoot.__nbfBoot) {
    globalForBoot.__nbfBoot = (async () => {
      await seedEssentials();
      await seedAdmin();
      await seedDemo();
    })().catch((e) => {
      globalForBoot.__nbfBoot = undefined;
      console.error("[bootstrap] failed (has the database schema been applied?)", e);
    });
  }
  return globalForBoot.__nbfBoot;
}
