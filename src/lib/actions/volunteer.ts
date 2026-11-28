"use server";

import { and, asc, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users, volunteerRoles } from "@/db/schema";
import { EXISTING_EMAIL_MESSAGE, registerUser, str } from "../accounts";
import { createSession, getCurrentUser, getSettings, limitByNetwork, requireMember } from "../auth";
import { VOLUNTEER_DIGITAL_SKILLS, VOLUNTEER_SKILL_LEVELS } from "../content";
import { ageOn } from "../rules";
import { submitVolunteerApplication, withdrawVolunteer, type VolunteerReferee } from "../services";
import { accountSchema, fieldErrors, volunteerSchema, type FormState } from "../validation";

const TEXT_FIELDS = [
  "phone", "dateOfBirth", "gender", "nationality", "address", "region", "district", "community", "whatsapp",
  "qualification", "institution", "course", "completionYear", "professionalQualification",
  "occupation", "employer", "yearsExperience", "previousExperience", "expertiseOther",
  "motivation", "assignmentOther", "preferredRegion",
  "ref1Name", "ref1Org", "ref1Phone", "ref1Email", "ref2Name", "ref2Org", "ref2Phone", "ref2Email", "signature",
];

/** Field names as they appear on the form, so the summary at the top can say exactly what to fix. */
const LABELS: Record<string, string> = {
  name: "Full name", email: "Email address", phone: "Telephone number", password: "Password", confirmPassword: "Confirm password",
  dateOfBirth: "Date of birth", gender: "Gender", nationality: "Nationality", address: "Residential address", region: "Region", district: "District/Municipality", community: "Community", whatsapp: "WhatsApp number",
  qualification: "Highest educational qualification", institution: "Name of institution", course: "Course of study", completionYear: "Year of completion", professionalQualification: "Professional qualification",
  occupation: "Current occupation", employer: "Employer/Organization", yearsExperience: "Years of work experience", previousExperience: "Previous volunteer or NGO experience", expertise: "Areas of professional expertise", expertiseOther: "Other area of expertise",
  motivation: "Why you want to volunteer", roleIds: "Preferred volunteer assignment", assignmentOther: "Other assignment", serviceAreas: "Preferred area of service", preferredRegion: "Preferred region", availability: "Availability",
  ref1Name: "Reference 1 name", ref1Org: "Reference 1 organization", ref1Phone: "Reference 1 telephone", ref1Email: "Reference 1 email",
  ref2Name: "Reference 2 name", ref2Org: "Reference 2 organization", ref2Phone: "Reference 2 telephone", ref2Email: "Reference 2 email",
  declaration: "Declaration", signature: "Signature",
};
const labelFor = (key: string) => (key.startsWith("skill_") ? `Digital skills: ${VOLUNTEER_DIGITAL_SKILLS[Number(key.slice(6))] ?? ""}` : (LABELS[key] ?? key));

/**
 * The Foundation's Volunteer Application Form (sections A to G). Everything is validated before
 * any account is created, and an application never creates a membership or takes a payment.
 */
export async function applyVolunteerAction(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await limitByNetwork("volunteer", 20, 3600))) return { ok: false, message: "Too many applications have been sent from this network in the last hour. Please try again a little later." };
  const settings = await getSettings();
  if (settings.volunteer_open !== "true") return { ok: false, message: "The Foundation is not accepting volunteer applications at the moment. Please contact us if you would like to help.", link: { href: "/contact", label: "Contact the Foundation" } };
  const current = await getCurrentUser();
  if (current?.role === "admin") return { ok: false, message: "Administrator accounts cannot apply to volunteer." };

  const all = (key: string) => fd.getAll(key).filter((x): x is string => typeof x === "string");
  const parsed = volunteerSchema.safeParse({
    ...Object.fromEntries(TEXT_FIELDS.map((key) => [key, str(fd, key)])),
    expertise: all("expertise"),
    roleIds: all("roleIds"),
    serviceAreas: all("serviceAreas"),
    availability: all("availability"),
  });
  const account = current ? null : accountSchema.safeParse({ name: str(fd, "name"), email: str(fd, "email"), phone: str(fd, "phone"), username: "", password: str(fd, "password"), confirmPassword: str(fd, "confirmPassword") });
  const errors: Record<string, string> = { ...(parsed.success ? {} : fieldErrors(parsed.error)), ...(account && !account.success ? fieldErrors(account.error) : {}) };

  // Section A: the minimum age comes from Settings and is checked against the date of birth.
  if (!errors.dateOfBirth) {
    const age = ageOn(str(fd, "dateOfBirth"));
    const minimum = Number(settings.volunteer_min_age) || 18;
    if (age === null || age > 100) errors.dateOfBirth = "Enter a valid date of birth.";
    else if (age < minimum) errors.dateOfBirth = `Volunteers must be ${minimum} or older.`;
  }
  // Section E: one level for each digital skill.
  const digitalSkills: Record<string, string> = {};
  VOLUNTEER_DIGITAL_SKILLS.forEach((skill, i) => {
    const level = str(fd, `skill_${i}`);
    if ((VOLUNTEER_SKILL_LEVELS as readonly string[]).includes(level)) digitalSkills[skill] = level;
    else errors[`skill_${i}`] = "Select your level.";
  });
  // Section G
  if (fd.get("declaration") !== "on") errors.declaration = "Please read the declaration and tick the box to agree to it.";

  const failed = (found: Record<string, string>): FormState => {
    const keys = Object.keys(found);
    return { ok: false, message: `Please correct ${keys.length === 1 ? "this" : "these"}: ${keys.map(labelFor).join("; ")}.`, errors: found };
  };
  if (!parsed.success || (account && !account.success) || Object.keys(errors).length) return failed(errors);
  const v = parsed.data;

  // Only assignments currently shown on the page can be chosen.
  const roles = v.roleIds.length ? await db.select().from(volunteerRoles).where(and(inArray(volunteerRoles.id, v.roleIds), eq(volunteerRoles.active, true))).orderBy(asc(volunteerRoles.sortOrder)) : [];
  const assignments = [...roles.map((r) => r.label), ...(v.assignmentOther ? [`Other: ${v.assignmentOther}`] : [])];
  if (!assignments.length) return failed({ roleIds: "Select at least one of the listed assignments, or describe another." });

  let userId = current?.id;
  if (!userId && account?.success) {
    const created = await registerUser({ ...account.data, username: undefined, smsConsent: false });
    if (!created.ok) {
      return created.error === EXISTING_EMAIL_MESSAGE
        ? { ok: false, message: `${created.error} Sign in first, then return to this form to apply with your existing account.`, errors: { email: "This email already has an account." }, link: { href: "/login", label: "Go to Member Login" } }
        : { ok: false, message: created.error };
    }
    userId = created.userId;
    await createSession(userId, false);
  } else if (userId) {
    // The telephone number on the form becomes the number on the applicant's account.
    await db.update(users).set({ phone: v.phone }).where(eq(users.id, userId));
  }
  if (!userId) return { ok: false, message: "Please complete the account details." };

  const references: [VolunteerReferee, VolunteerReferee] = [
    { name: v.ref1Name, organisation: v.ref1Org, phone: v.ref1Phone, email: v.ref1Email || null },
    { name: v.ref2Name, organisation: v.ref2Org, phone: v.ref2Phone, email: v.ref2Email || null },
  ];
  const result = await submitVolunteerApplication(userId, {
    dateOfBirth: v.dateOfBirth,
    gender: v.gender,
    nationality: v.nationality,
    address: v.address,
    region: v.region,
    district: v.district,
    community: v.community,
    whatsapp: v.whatsapp || null,
    qualification: v.qualification,
    institution: v.institution || null,
    course: v.course || null,
    completionYear: v.completionYear ? Number(v.completionYear) : null,
    professionalQualification: v.professionalQualification || null,
    occupation: v.occupation,
    employer: v.employer || null,
    yearsExperience: Number(v.yearsExperience),
    previousExperience: v.previousExperience || null,
    expertise: [...v.expertise, ...(v.expertiseOther ? [`Other: ${v.expertiseOther}`] : [])],
    motivation: v.motivation,
    assignments,
    serviceAreas: v.serviceAreas,
    preferredRegion: v.preferredRegion,
    availability: v.availability,
    digitalSkills,
    references,
    signatureName: v.signature,
  });
  if (!result.ok) return { ok: false, message: result.error, link: { href: "/dashboard", label: "Open your dashboard" } };
  redirect("/dashboard?notice=volunteer-submitted");
}

export async function withdrawVolunteerAction(): Promise<FormState> {
  const user = await requireMember("/dashboard");
  const result = await withdrawVolunteer(user.id);
  if (!result.ok) return { ok: false, message: result.error };
  revalidatePath("/dashboard");
  return { ok: true, message: "Your volunteer application has been withdrawn. Thank you for offering to serve. You can apply again at any time." };
}
