"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { applicationOptions, applications, partnerships } from "@/db/schema";
import { str } from "../accounts";
import { getBaseUrl, getSettings, limitByNetwork } from "../auth";
import { sendEmail } from "../notify";
import { toPesewas, validateDonationAmount } from "../rules";
import { audit, startDonationCheckout } from "../services";
import { SETTING_DEFAULTS } from "../settings";
import { applicationSchema, donationSchema, fieldErrors, invalid, partnershipSchema, type FormState } from "../validation";

/** Records an application for Foundation review. It never takes payment. */
export async function submitApplicationAction(_prev: FormState, fd: FormData): Promise<FormState> {
  // Sized for a class applying together from one school or NGO network.
  if (!(await limitByNetwork("apply", 40, 3600))) return { ok: false, message: "Too many applications have been sent from this network in the last hour. Please try again a little later." };
  const parsed = applicationSchema.safeParse({
    fullName: str(fd, "fullName"),
    phone: str(fd, "phone"),
    email: str(fd, "email"),
    categories: fd.getAll("categories").filter((v): v is string => typeof v === "string"),
    courseNames: str(fd, "courseNames"),
    institution: str(fd, "institution"),
    applicantStatus: str(fd, "applicantStatus"),
    staffTitle: str(fd, "staffTitle") || undefined,
    optionId: str(fd, "optionId"),
    consent: str(fd, "consent"),
  });
  if (!parsed.success) return invalid(fieldErrors(parsed.error));
  const v = parsed.data;
  const [option] = await db.select().from(applicationOptions).where(and(eq(applicationOptions.id, v.optionId), eq(applicationOptions.active, true))).limit(1);
  if (!option) return invalid({ optionId: "Select one of the listed subscription options." });

  const [row] = await db
    .insert(applications)
    .values({ fullName: v.fullName, phone: v.phone, email: v.email, categories: v.categories.join("; "), courseNames: v.courseNames, institution: v.institution, applicantStatus: v.applicantStatus, staffTitle: v.applicantStatus === "staff" ? v.staffTitle : null, optionLabel: option.label, consentAt: new Date() })
    .returning({ id: applications.id });
  await audit(null, "application.submitted", "application", row.id);
  await sendEmail(v.email, "We have received your application", `Hello ${v.fullName},\n\nYour application (number ${row.id}) has been recorded for Foundation review. No payment has been taken.\n\nSubmitting an application does not guarantee a scholarship or training place. The Foundation will contact you about next steps.`);
  return { ok: true, message: `Thank you, ${v.fullName}. Your application (number ${row.id}) has been recorded for Foundation review. No payment has been taken, and a place is not guaranteed. The Foundation will contact you about next steps.` };
}

export async function submitPartnershipAction(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await limitByNetwork("partnership-apply", 20, 3600))) return { ok: false, message: "Too many partnership proposals from this connection. Please try again in an hour." };
  const parsed = partnershipSchema.safeParse({
    organizationType: str(fd, "organizationType"),
    organization: str(fd, "organization"),
    organizationWebsite: str(fd, "organizationWebsite"),
    contactTitle: str(fd, "contactTitle"),
    contactName: str(fd, "contactName"),
    contactEmail: str(fd, "contactEmail"),
    contactWebsite: str(fd, "contactWebsite"),
    phone: str(fd, "phone"),
    purpose: str(fd, "purpose"),
    collaborationMethods: fd.getAll("collaborationMethods").filter((v): v is string => typeof v === "string"),
    location: str(fd, "location"),
    startDate: str(fd, "startDate"),
    beneficiaries: fd.getAll("beneficiaries").filter((v): v is string => typeof v === "string"),
    expectedBeneficiaries: str(fd, "expectedBeneficiaries"),
    trainingCourses: fd.getAll("trainingCourses").filter((v): v is string => typeof v === "string"),
    expectedMembers: str(fd, "expectedMembers"),
    contribution: str(fd, "contribution"),
    expectations: str(fd, "expectations"),
    agreement: str(fd, "agreement"),
    approvedBy: str(fd, "approvedBy"),
    approvedDate: str(fd, "approvedDate"),
    declaration: str(fd, "declaration"),
  });
  if (!parsed.success) return invalid(fieldErrors(parsed.error));
  const v = parsed.data;
  const [row] = await db.insert(partnerships).values({
    organizationType: v.organizationType,
    organization: v.organization,
    organizationWebsite: v.organizationWebsite || null,
    contactTitle: v.contactTitle,
    contactName: v.contactName,
    contactEmail: v.contactEmail,
    contactWebsite: v.contactWebsite || null,
    phone: v.phone,
    purpose: v.purpose,
    collaborationMethods: v.collaborationMethods.join("; "),
    location: v.location,
    startDate: v.startDate,
    beneficiaries: v.beneficiaries.join("; "),
    expectedBeneficiaries: v.expectedBeneficiaries,
    trainingCourses: v.trainingCourses.join("; "),
    expectedMembers: v.expectedMembers,
    contribution: v.contribution,
    expectations: v.expectations || null,
    agreement: v.agreement,
    approvedBy: v.approvedBy || null,
    approvedDate: v.approvedDate || null,
    declarationAt: new Date(),
  }).returning({ id: partnerships.id });
  await audit(null, "partnership.submitted", "partnership", row.id, v.organization);
  await sendEmail(v.contactEmail, "We have received your partnership proposal", `Hello ${v.contactName},\n\nThank you. Your partnership proposal for ${v.organization} (reference ${row.id}) has been received for Foundation review. The Foundation will contact you about next steps.`);
  return { ok: true, message: `Thank you, ${v.contactName}. Your partnership proposal (reference ${row.id}) has been submitted for Foundation review.` };
}

export async function donateAction(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await limitByNetwork("donate", 40, 3600))) return { ok: false, message: "Too many attempts from this connection. Please try again later." };
  const parsed = donationSchema.safeParse({ donorName: str(fd, "donorName") || undefined, email: str(fd, "email"), amount: str(fd, "amount") });
  if (!parsed.success) return invalid(fieldErrors(parsed.error));
  const settings = await getSettings();
  const min = toPesewas(settings.donation_min) ?? toPesewas(SETTING_DEFAULTS.donation_min)!;
  const max = toPesewas(settings.donation_max) ?? toPesewas(SETTING_DEFAULTS.donation_max)!;
  const amount = validateDonationAmount(parsed.data.amount, min, max);
  if ("error" in amount) return invalid({ amount: amount.error });
  const checkout = await startDonationCheckout({ donorName: parsed.data.donorName ?? null, email: parsed.data.email, amountPesewas: amount.pesewas, baseUrl: await getBaseUrl() });
  redirect(checkout.url);
}
