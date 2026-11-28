"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { affiliates, memberships, messages, users, type PlatformKey } from "@/db/schema";
import { str } from "../accounts";
import { getBaseUrl, getCurrentUser, getLinkBaseUrl, requireMember } from "../auth";
import { canEnrolBeneficiaries, normalizeGhPhone } from "../rules";
import { affiliateInfo, audit, enrolBeneficiary, ensureMembership, finalizeByReference, getMembership, getPaymentView, messageAdmin, rateLimit, requestAccess, startMembershipCheckout } from "../services";
import { emailConfigured, isDemoMode, paystackConfigured } from "../settings";
import { beneficiarySchema, fieldErrors, invalid, messageSchema, type FormState } from "../validation";

/** Pay or renew the signed-in member's own Bronze or Affiliate membership. */
export async function payMembershipAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireMember("/dashboard");
  const category = str(fd, "category");
  if (category !== "bronze" && category !== "affiliate") return { ok: false, message: "Only Bronze and Affiliate memberships are paid for by the account holder." };
  if (category === "affiliate") {
    const [aff] = await db.select(affiliateInfo).from(affiliates).where(eq(affiliates.ownerUserId, user.id)).limit(1);
    if (!aff || aff.status !== "approved") return { ok: false, message: "The affiliate fee can only be paid after the Foundation has approved your organisation's application." };
  }
  const membership = await ensureMembership(user.id, category);
  const checkout = await startMembershipCheckout({ payerUserId: user.id, payerEmail: user.email, membershipId: membership.id, baseUrl: await getBaseUrl() });
  if (!checkout.ok) return { ok: false, message: checkout.error };
  redirect(checkout.url);
}

export async function updateSmsPreferenceAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireMember("/dashboard");
  const consent = fd.get("smsConsent") === "on";
  const phone = str(fd, "phone").trim();
  if (consent && !normalizeGhPhone(phone)) return invalid({ phone: "Enter a valid mobile number to receive SMS copies." });
  await db.update(users).set({ phone: phone || null, smsConsent: consent, smsConsentAt: consent ? new Date() : null }).where(eq(users.id, user.id));
  await audit(user.id, consent ? "sms.consent_given" : "sms.consent_withdrawn", "user", user.id);
  revalidatePath("/dashboard");
  return { ok: true, message: consent ? "Saved. You have agreed to receive SMS copies of Foundation messages. You can withdraw consent here at any time." : "Saved. You will not receive SMS messages from the Foundation." };
}

export async function requestAccessAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireMember("/dashboard");
  const result = await requestAccess(user.id, str(fd, "platform") as PlatformKey, str(fd, "note").trim().slice(0, 500) || null);
  if (!result.ok) return { ok: false, message: result.error };
  revalidatePath("/dashboard");
  return { ok: true, message: "Your request has been sent to the Foundation for review. Approval is not automatic, and each platform is reviewed separately." };
}

export async function messageAdminAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireMember("/dashboard");
  if (!(await rateLimit(`msg:${user.id}`, 10, 3600))) return { ok: false, message: "You have sent several messages recently. Please wait a little before sending another." };
  const parsed = messageSchema.safeParse({ subject: str(fd, "subject"), body: str(fd, "body") });
  if (!parsed.success) return invalid(fieldErrors(parsed.error));
  await messageAdmin(user.id, parsed.data.subject, parsed.data.body);
  revalidatePath("/dashboard");
  return { ok: true, message: "Your message has been sent to the Foundation team. Replies will appear in your inbox on this page." };
}

export async function markReadAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireMember("/dashboard");
  const id = Number(str(fd, "id"));
  if (Number.isInteger(id)) {
    // Scoped to the signed-in member: nobody can mark another member's message.
    await db.update(messages).set({ readAt: new Date() }).where(and(eq(messages.id, id), eq(messages.userId, user.id), eq(messages.direction, "to_member"), isNull(messages.readAt)));
  }
  revalidatePath("/dashboard");
  return { ok: true };
}

/* ---------- affiliate owner actions ---------- */

export async function enrolBeneficiaryAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireMember("/dashboard/affiliate");
  if (!(await rateLimit(`enrol:${user.id}`, 60, 3600))) return { ok: false, message: "Too many enrolments in a short time. Please try again later." };
  const parsed = beneficiarySchema.safeParse({ name: str(fd, "name"), email: str(fd, "email"), phone: str(fd, "phone") });
  if (!parsed.success) return invalid(fieldErrors(parsed.error));
  if (fd.get("eligible") !== "on") return invalid({ eligible: "Please confirm the learner is eligible and has agreed to be enrolled." });
  const baseUrl = await getLinkBaseUrl();
  if (!baseUrl) return { ok: false, message: "Invitations cannot be sent yet because this site's public address has not been configured. Please contact the Foundation; nothing has been saved." };
  const result = await enrolBeneficiary({ ownerUserId: user.id, ...parsed.data, baseUrl });
  if (!result.ok) return { ok: false, message: result.error };
  revalidatePath("/dashboard/affiliate");
  const state: FormState = {
    ok: true,
    message:
      result.emailStatus === "sent"
        ? `${parsed.data.name} has been enrolled. We have emailed them a one-time link to choose their own password. Pay the beneficiary fee from the list below to activate the membership.`
        : `${parsed.data.name} has been enrolled, but the invitation email could not be sent (email delivery is ${result.emailStatus === "not_configured" ? "not configured on this site" : "currently failing"}). Ask the learner to use “Forgot your password” on the Member Login page once email is working, or contact the Foundation.`,
  };
  if (isDemoMode() && !emailConfigured()) state.secret = { label: "Demo mode only: the learner's one-time set-password link (normally sent by email, never shown).", value: result.inviteUrl };
  return state;
}

/** The affiliate pays (or renews) the annual fee for one of its own beneficiaries. */
export async function payBeneficiaryAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireMember("/dashboard/affiliate");
  const [aff] = await db.select(affiliateInfo).from(affiliates).where(eq(affiliates.ownerUserId, user.id)).limit(1);
  const gate = canEnrolBeneficiaries(aff, aff ? await getMembership(user.id, "affiliate") : null);
  if (!gate.allowed || !aff) return { ok: false, message: gate.reason };
  const id = Number(str(fd, "membershipId"));
  const [m] = await db.select().from(memberships).where(and(eq(memberships.id, id), eq(memberships.category, "beneficiary"), eq(memberships.affiliateId, aff.id))).limit(1);
  if (!m) return { ok: false, message: "That beneficiary is not enrolled through your organisation." };
  const checkout = await startMembershipCheckout({ payerUserId: user.id, payerEmail: user.email, membershipId: m.id, baseUrl: await getBaseUrl() });
  if (!checkout.ok) return { ok: false, message: checkout.error };
  redirect(checkout.url);
}

export async function updateDirectoryConsentAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireMember("/dashboard/affiliate");
  const consent = fd.get("directoryConsent") === "on";
  const updated = await db.update(affiliates).set({ directoryConsent: consent }).where(eq(affiliates.ownerUserId, user.id)).returning({ id: affiliates.id });
  if (!updated.length) return { ok: false, message: "No affiliate organisation is linked to this account." };
  await audit(user.id, consent ? "directory.consent_given" : "directory.consent_withdrawn", "affiliate", updated[0].id);
  revalidatePath("/dashboard/affiliate");
  revalidatePath("/affiliates");
  return { ok: true, message: consent ? "Saved. Your organisation will be listed in the public Affiliate Directory while it is approved and its membership is active." : "Saved. Your organisation will not appear in the public Affiliate Directory." };
}

/**
 * DEMO ONLY. Lets a preview without Paystack keys show the success and failure states.
 * Refused unless SEED_DEMO=true AND no Paystack key is set, so it cannot exist in production.
 */
export async function simulatePaymentAction(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!isDemoMode() || paystackConfigured()) return { ok: false, message: "Payment simulation is not available." };
  const reference = str(fd, "reference");
  const view = await getPaymentView(reference);
  if (!view) return { ok: false, message: "Payment not found." };
  if (view.kind === "membership") {
    const user = await getCurrentUser();
    if (!user || user.id !== view.payerUserId) return { ok: false, message: "Sign in as the member who started this payment to simulate it." };
  }
  await finalizeByReference(reference, { outcome: str(fd, "outcome") === "success" ? "success" : "failed", via: "demo" });
  revalidatePath(`/payment/${reference}`);
  return { ok: true };
}
