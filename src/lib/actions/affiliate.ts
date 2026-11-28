"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { affiliates } from "@/db/schema";
import { EXISTING_EMAIL_MESSAGE, registerUser, str } from "../accounts";
import { createSession, getCurrentUser, limitByNetwork } from "../auth";
import { audit, notifyMember } from "../services";
import { accountSchema, affiliateSchema, fieldErrors, invalid, readLogo, type FormState } from "../validation";

/** Submits an organisation for review. Everything is validated before any account is created. */
export async function applyAffiliateAction(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await limitByNetwork("affiliate-apply", 20, 3600))) return { ok: false, message: "Too many applications from this connection. Please try again in an hour." };
  const current = await getCurrentUser();
  if (current?.role === "admin") return { ok: false, message: "Administrator accounts cannot apply as an affiliate organisation." };
  if (current?.affiliateId) return { ok: false, message: "This account has already submitted an affiliate application.", link: { href: "/dashboard/affiliate", label: "Open your Affiliate-Dashboard" } };

  const org = affiliateSchema.safeParse({ orgName: str(fd, "orgName"), orgType: str(fd, "orgType"), registrationNumber: str(fd, "registrationNumber"), location: str(fd, "location"), website: str(fd, "website"), orgPhone: str(fd, "orgPhone") });
  const account = current ? null : accountSchema.safeParse({ name: str(fd, "name"), email: str(fd, "email"), phone: str(fd, "phone"), username: "", password: str(fd, "password"), confirmPassword: str(fd, "confirmPassword") });
  const errors: Record<string, string> = { ...(org.success ? {} : fieldErrors(org.error)), ...(account && !account.success ? fieldErrors(account.error) : {}) };
  if (fd.get("declaration") !== "on") errors.declaration = "Please confirm the information is accurate and that you are authorised to apply for the organisation.";
  const logo = await readLogo(fd.get("logo"));
  if (logo && "error" in logo) errors.logo = logo.error;
  if (!org.success || (account && !account.success) || Object.keys(errors).length) return invalid(errors);

  let ownerUserId = current?.id;
  if (!ownerUserId && account?.success) {
    const created = await registerUser({ ...account.data, username: undefined, smsConsent: false });
    if (!created.ok) {
      return created.error === EXISTING_EMAIL_MESSAGE
        ? { ok: false, message: `${created.error} Sign in first, then return to this form to apply with your existing account.`, errors: { email: "This email already has an account." }, link: { href: "/login", label: "Go to Member Login" } }
        : { ok: false, message: created.error };
    }
    ownerUserId = created.userId;
    await createSession(ownerUserId, false);
  }
  if (!ownerUserId) return { ok: false, message: "Please complete the account details." };

  const [existing] = await db.select({ id: affiliates.id }).from(affiliates).where(eq(affiliates.ownerUserId, ownerUserId)).limit(1);
  if (existing) return { ok: false, message: "This account has already submitted an affiliate application." };
  const [row] = await db
    .insert(affiliates)
    .values({ ownerUserId, ...org.data, website: org.data.website || null, logoMime: logo && "mime" in logo ? logo.mime : null, logoData: logo && "data" in logo ? logo.data : null, directoryConsent: fd.get("directoryConsent") === "on" })
    .returning({ id: affiliates.id });
  await audit(ownerUserId, "affiliate.applied", "affiliate", row.id, org.data.orgName);
  await notifyMember(ownerUserId, "We have received your affiliate application", `Thank you. The application for ${org.data.orgName} has been submitted for Foundation review. No fee is due yet. If the application is approved, you will be asked to pay the annual affiliate fee to activate your membership, after which you can enrol eligible beneficiaries.`);
  redirect("/dashboard/affiliate?notice=submitted");
}
