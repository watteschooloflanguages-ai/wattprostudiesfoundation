"use server";

import { and, eq, gt, isNull, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { applicationOptions, applications, faqs, memberships, messages, partnerships, settings, users, volunteerRoles, volunteers, type AccessStatus, type ApplicationStatus, type MembershipCategory, type MembershipStatus, type PartnershipStatus, type VolunteerStatus } from "@/db/schema";
import { str } from "../accounts";
import { requireAdmin } from "../auth";
import { parseCommencement, toPesewas } from "../rules";
import { audit, decideAccess, grantComplimentary, reviewAffiliate, reviewVolunteer, runMaintenance, runReminders, sendAdminMessage, setMembershipStatus } from "../services";
import { BOOLEAN_SETTINGS, SETTING_DEFAULTS, type SettingKey } from "../settings";
import { fieldErrors, invalid, messageSchema, type FormState } from "../validation";

// Every action below starts with requireAdmin(): the role is checked on the server for each request.

const done = (message: string): FormState => {
  revalidatePath("/admin");
  return { ok: true, message };
};
const fail = (message: string): FormState => ({ ok: false, message });

export async function adminSetMembershipStatus(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const result = await setMembershipStatus({ adminId: admin.id, membershipId: Number(str(fd, "membershipId")), status: str(fd, "status") as MembershipStatus });
  return result.ok ? done("Membership status updated and the member notified.") : fail(result.error);
}

export async function adminSendMessage(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = messageSchema.safeParse({ subject: str(fd, "subject"), body: str(fd, "body") });
  if (!parsed.success) return invalid(fieldErrors(parsed.error));
  const audience = str(fd, "audience");
  let userIds: number[] = [];
  if (audience === "one") {
    const [u] = await db.select({ id: users.id }).from(users).where(eq(users.email, str(fd, "email").trim().toLowerCase())).limit(1);
    if (!u) return invalid({ email: "No member account uses that email address." });
    userIds = [u.id];
  } else if (audience === "volunteers") {
    userIds = (await db.select({ userId: volunteers.userId }).from(volunteers).where(eq(volunteers.status, "approved"))).map((r) => r.userId);
    if (!userIds.length) return fail("There are no approved volunteers yet, so no message was sent.");
  } else if (["bronze", "affiliate", "beneficiary", "all"].includes(audience)) {
    const now = new Date();
    const live = and(eq(memberships.status, "active"), or(isNull(memberships.expiresAt), gt(memberships.expiresAt, now)));
    const rows = await db.select({ userId: memberships.userId }).from(memberships).where(audience === "all" ? live : and(live, eq(memberships.category, audience as MembershipCategory)));
    userIds = Array.from(new Set(rows.map((r) => r.userId)));
    if (!userIds.length) return fail("Nobody currently matches that audience, so no message was sent.");
  } else return fail("Choose who should receive the message.");

  const alsoSms = fd.get("alsoSms") === "on";
  const summary = await sendAdminMessage({ adminId: admin.id, userIds, subject: parsed.data.subject, body: parsed.data.body, alsoSms });
  const sms = alsoSms
    ? ` SMS: ${summary.sms.sent ?? 0} accepted by the SMS provider, ${summary.sms.failed ?? 0} failed, ${summary.sms.no_consent ?? 0} skipped (no consent), ${summary.sms.no_phone ?? 0} skipped (no valid number), ${summary.sms.not_configured ?? 0} not sent (SMS not configured).`
    : "";
  return done(`On-site message delivered to ${summary.delivered} member inbox(es).${sms}`);
}

export async function adminMarkMessageRead(_p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  await db.update(messages).set({ readAt: new Date() }).where(and(eq(messages.id, Number(str(fd, "id"))), eq(messages.direction, "to_admin")));
  return done("Marked as read.");
}

export async function adminReviewAffiliate(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const decision = str(fd, "decision");
  if (decision !== "approved" && decision !== "rejected") return fail("Choose approve or reject.");
  const result = await reviewAffiliate({ adminId: admin.id, affiliateId: Number(str(fd, "affiliateId")), decision, note: str(fd, "note") || null });
  return result.ok ? done(`Application ${decision}. The organisation has been notified.`) : fail(result.error);
}

export async function adminUpdateApplication(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const status = str(fd, "status") as ApplicationStatus;
  if (!["pending", "reviewing", "accepted", "rejected"].includes(status)) return fail("Choose a valid status.");
  const id = Number(str(fd, "id"));
  const updated = await db.update(applications).set({ status, adminNotes: str(fd, "adminNotes").trim().slice(0, 4000) || null, updatedAt: new Date() }).where(eq(applications.id, id)).returning({ id: applications.id });
  if (!updated.length) return fail("Application not found.");
  await audit(admin.id, "application.updated", "application", id, `status: ${status}`);
  return done("Application saved. Notes are private to administrators; the applicant is not notified automatically.");
}

export async function adminReviewPartnership(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const status = str(fd, "status") as PartnershipStatus;
  if (!["pending", "reviewing", "accepted", "rejected"].includes(status)) return fail("Choose a valid partnership status.");
  const id = Number(str(fd, "id"));
  if (!Number.isSafeInteger(id) || id < 1) return fail("Partnership proposal not found.");
  const updated = await db.update(partnerships).set({
    status,
    adminNotes: str(fd, "adminNotes").trim().slice(0, 4000) || null,
    reviewedAt: new Date(),
    reviewedBy: admin.id,
    updatedAt: new Date(),
  }).where(eq(partnerships.id, id)).returning({ id: partnerships.id });
  if (!updated.length) return fail("Partnership proposal not found.");
  await audit(admin.id, "partnership.reviewed", "partnership", id, `status: ${status}`);
  return done("Partnership review saved. Private notes are not sent to the applicant.");
}

export async function adminDecideAccess(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const result = await decideAccess({
    adminId: admin.id,
    accessId: Number(str(fd, "accessId")),
    status: str(fd, "status") as AccessStatus,
    adminNotes: str(fd, "adminNotes").slice(0, 2000) || null,
    providerAccountRef: str(fd, "providerAccountRef").slice(0, 200) || null,
    providerConfirmed: fd.get("providerConfirmed") === "on",
  });
  return result.ok ? done("Saved for this platform only. The member has been notified of any status change.") : fail(result.error);
}

export async function adminGrantComplimentary(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const category = str(fd, "category");
  const fundingType = str(fd, "fundingType");
  if (!["bronze", "affiliate", "beneficiary"].includes(category)) return invalid({ category: "Select a membership category." });
  if (fundingType !== "complimentary" && fundingType !== "sponsored") return invalid({ fundingType: "Select complimentary or sponsored." });
  const result = await grantComplimentary({ adminId: admin.id, email: str(fd, "email"), category: category as MembershipCategory, fundingType, reason: str(fd, "reason") });
  return result.ok ? done("Membership granted and recorded in the audit log. No payment was created, so this is not counted as revenue.") : fail(result.error);
}

export async function adminRunReminders(): Promise<FormState> {
  await requireAdmin();
  const r = await runReminders();
  const m = await runMaintenance();
  return done(`Checked ${r.checked} active membership(s): ${r.reminded} renewal reminder(s) sent, ${r.expired} marked expired. Housekeeping: ${m.rechecked} pending payment(s) re-checked with Paystack, ${m.closedCheckouts} abandoned checkout(s) closed, ${m.expiredSessions} expired session(s) removed.`);
}

const isHttpsUrl = (v: string) => /^https:\/\/[^\s]+\.[^\s]+$/i.test(v);

export async function adminSaveSettings(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const next: Record<string, string> = {};
  const errors: Record<string, string> = {};
  for (const key of Object.keys(SETTING_DEFAULTS) as SettingKey[]) next[key] = BOOLEAN_SETTINGS.includes(key) ? (fd.get(key) === "on" ? "true" : "false") : str(fd, key).trim();

  for (const key of ["bronze_fee", "affiliate_fee", "beneficiary_fee", "donation_min", "donation_max"] as const) {
    const p = toPesewas(next[key]);
    if (p === null || p <= 0) errors[key] = "Enter an amount in GHS greater than zero, for example 60.00.";
    else next[key] = (p / 100).toFixed(2);
  }
  if (!errors.donation_min && !errors.donation_max && toPesewas(next.donation_min)! >= toPesewas(next.donation_max)!) errors.donation_max = "The maximum donation must be greater than the minimum.";
  if (next.renewal_policy !== "calendar_year" && next.renewal_policy !== "anniversary") errors.renewal_policy = "Choose a renewal policy.";
  const [mm, dd] = parseCommencement(next.commencement_date);
  if (`${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}` !== next.commencement_date) errors.commencement_date = "Use MM-DD, for example 01-01 for 1 January.";
  if (!/^\d{1,3}$/.test(next.reminder_days) || Number(next.reminder_days) < 1) errors.reminder_days = "Enter a number of days between 1 and 999.";
  if (!/^\d{9,15}$/.test(next.whatsapp_number)) errors.whatsapp_number = "Use digits only with the country code, for example 233201255448.";
  for (const key of ["bonjour_url", "watt_eschool_url", "watt_url"] as const) if (!isHttpsUrl(next[key])) errors[key] = "Enter a full https:// address.";
  if (next.donate_button_text.length < 2 || next.donate_button_text.length > 30) errors.donate_button_text = "Use between 2 and 30 characters.";
  if (!/^[a-z_]+(,[a-z_]+)*$/.test(next.paystack_channels.replace(/\s/g, ""))) errors.paystack_channels = "Use a comma-separated list such as card,mobile_money.";
  if (next.paystack_public_key && !/^pk_(test|live)_[A-Za-z0-9]+$/.test(next.paystack_public_key)) errors.paystack_public_key = "A Paystack public key starts with pk_test_ or pk_live_. Never paste the secret key here.";
  if (next.sms_sender_id.length > 11) errors.sms_sender_id = "Sender IDs are at most 11 characters.";
  if (!/^\d{1,2}$/.test(next.volunteer_min_age) || Number(next.volunteer_min_age) < 16) errors.volunteer_min_age = "Enter a minimum age of 16 or more.";
  if (Object.keys(errors).length) return invalid(errors);
  next.paystack_channels = next.paystack_channels.replace(/\s/g, "");

  const current = Object.fromEntries((await db.select().from(settings)).map((r) => [r.key, r.value]));
  const changed: string[] = [];
  for (const [key, value] of Object.entries(next)) {
    if ((current[key] ?? SETTING_DEFAULTS[key as SettingKey]) === value) continue;
    await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
    changed.push(`${key}: "${current[key] ?? ""}" → "${value}"`);
  }
  if (changed.length) await audit(admin.id, "settings.updated", "settings", null, changed.join("; "));
  revalidatePath("/", "layout");
  return done(changed.length ? `Saved ${changed.length} change(s). New fees apply to payments started from now on.` : "No changes to save.");
}

export async function adminSaveFaq(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const question = str(fd, "question").trim();
  const answer = str(fd, "answer").trim();
  if (question.length < 5 || answer.length < 5) return fail("Enter both a question and an answer.");
  const values = { question, answer, sortOrder: Number(str(fd, "sortOrder")) || 0, published: fd.get("published") === "on", needsConfirmation: fd.get("needsConfirmation") === "on", updatedAt: new Date() };
  const id = Number(str(fd, "id"));
  if (id) {
    await db.update(faqs).set(values).where(eq(faqs.id, id));
    await audit(admin.id, "faq.updated", "faq", id, question);
  } else {
    const [row] = await db.insert(faqs).values(values).returning({ id: faqs.id });
    await audit(admin.id, "faq.created", "faq", row.id, question);
  }
  revalidatePath("/faqs");
  return done("FAQ saved.");
}

export async function adminSaveOption(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const label = str(fd, "label").trim();
  if (label.length < 3 || label.length > 200) return fail("Enter the option wording (3–200 characters).");
  const values = { label, sortOrder: Number(str(fd, "sortOrder")) || 0, active: fd.get("active") === "on", confirmed: fd.get("confirmed") === "on" };
  const id = Number(str(fd, "id"));
  if (id) await db.update(applicationOptions).set(values).where(eq(applicationOptions.id, id));
  else await db.insert(applicationOptions).values(values);
  await audit(admin.id, id ? "application_option.updated" : "application_option.created", "application_option", id || null, label);
  revalidatePath("/application");
  return done("Subscription option saved.");
}

export async function adminReviewVolunteer(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const result = await reviewVolunteer({
    adminId: admin.id,
    volunteerId: Number(str(fd, "volunteerId")),
    status: str(fd, "status") as VolunteerStatus,
    adminNotes: str(fd, "adminNotes").slice(0, 4000) || null,
    referencesChecked: fd.get("referencesChecked") === "on",
    safeguardingBriefed: fd.get("safeguardingBriefed") === "on",
  });
  return result.ok ? done("Review saved. The volunteer is notified when their status changes; notes stay private.") : fail(result.error);
}

export async function adminSaveVolunteerRole(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const label = str(fd, "label").trim();
  if (label.length < 3 || label.length > 120) return fail("Enter the role name (3–120 characters).");
  const values = { label, description: str(fd, "description").trim().slice(0, 400), sortOrder: Number(str(fd, "sortOrder")) || 0, active: fd.get("active") === "on", confirmed: fd.get("confirmed") === "on" };
  const id = Number(str(fd, "id"));
  if (id) await db.update(volunteerRoles).set(values).where(eq(volunteerRoles.id, id));
  else await db.insert(volunteerRoles).values(values);
  await audit(admin.id, id ? "volunteer_role.updated" : "volunteer_role.created", "volunteer_role", id || null, label);
  revalidatePath("/volunteer");
  return done("Volunteer role saved.");
}
