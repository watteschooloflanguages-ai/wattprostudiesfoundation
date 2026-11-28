import { z } from "zod";
import { COURSE_CATEGORIES, EQUIVALENT_EXPERIENCE, GHANA_REGIONS, ORG_TYPES, PARTNERSHIP_AGREEMENTS, PARTNERSHIP_BENEFICIARIES, PARTNERSHIP_BENEFICIARY_RANGES, PARTNERSHIP_MEMBER_RANGES, PARTNERSHIP_METHODS, PARTNERSHIP_ORG_TYPES, PARTNERSHIP_START_DATES, PARTNERSHIP_TRAINING, VOLUNTEER_AVAILABILITY, VOLUNTEER_EXPERTISE, VOLUNTEER_GENDERS, VOLUNTEER_QUALIFICATIONS, VOLUNTEER_SERVICE_AREAS } from "./content";
import { passwordProblem } from "./rules";

export type FormState = { ok: boolean; message?: string; errors?: Record<string, string>; link?: { href: string; label: string }; secret?: { label: string; value: string } };

const name = z.string().trim().min(2, "Enter the full name.").max(120, "Use 120 characters or fewer.");
const email = z.string().trim().toLowerCase().max(200).email("Enter a valid email address.");
const phone = z.string().trim().regex(/^\+?[0-9][0-9\s-]{7,18}$/, "Enter a valid phone number, for example 024 323 9497.");
const password = z.string().superRefine((value, ctx) => {
  const problem = passwordProblem(value);
  if (problem) ctx.addIssue({ code: "custom", message: problem });
});
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid approval date.").refine((value) => {
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}, "Enter a valid approval date.");

export const accountSchema = z
  .object({
    name,
    email,
    phone,
    username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,30}$/, "Use 3–30 letters, numbers, dots, dashes or underscores.").optional().or(z.literal("")),
    password,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "The two passwords do not match." });

export const passwordPairSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "The two passwords do not match." });

export const applicationSchema = z
  .object({
    fullName: name,
    phone,
    email,
    categories: z.array(z.enum(COURSE_CATEGORIES)).min(1, "Select at least one course category."),
    courseNames: z.string().trim().min(2, "Enter the course name(s) you are interested in.").max(500),
    institution: z.string().trim().min(1, "Enter your institution or organisation, or “None”.").max(200),
    applicantStatus: z.enum(["student", "staff"], { message: "Select Student or Staff." }),
    staffTitle: z.string().trim().max(120).optional(),
    optionId: z.coerce.number().int().positive("Select a subscription option."),
    consent: z.literal("on", { message: "Please confirm you have read the rules and consent to the review of your application." }),
  })
  .refine((v) => v.applicantStatus !== "staff" || !!v.staffTitle, { path: ["staffTitle"], message: "Staff applicants must enter their staff title." });

export const donationSchema = z.object({
  donorName: z.string().trim().max(120).optional(),
  email,
  amount: z.string().trim().min(1, "Enter a donation amount."),
});

export const affiliateSchema = z.object({
  orgName: z.string().trim().min(2, "Enter the organisation name.").max(200),
  orgType: z.enum(ORG_TYPES.map((t) => t.key) as [string, ...string[]], { message: "Select the organisation type." }),
  registrationNumber: z.string().trim().min(2, "Enter the registration number.").max(100),
  location: z.string().trim().min(2, "Enter the organisation's location.").max(200),
  website: z.string().trim().max(300).regex(/^https?:\/\/[^\s]+\.[^\s]+$/i, "Enter a full web address starting with http:// or https://.").optional().or(z.literal("")),
  orgPhone: phone,
});

export const partnershipSchema = z.object({
  organizationType: z.enum(PARTNERSHIP_ORG_TYPES, { message: "Choose your organisation type." }),
  organization: z.string().trim().min(2, "Enter your organisation name.").max(200),
  organizationWebsite: z.string().trim().max(300).regex(/^https?:\/\/[^\s]+\.[^\s]+$/i, "Enter a full web address starting with http:// or https://.").optional().or(z.literal("")),
  contactTitle: z.enum(["Mr.", "Ms.", "Mrs.", "Dr.", "Rev."], { message: "Choose a title." }),
  contactName: name,
  contactEmail: email,
  contactWebsite: z.string().trim().max(300).regex(/^https?:\/\/[^\s]+\.[^\s]+$/i, "Enter a full web address starting with http:// or https://.").optional().or(z.literal("")),
  phone,
  purpose: z.string().trim().min(10, "Describe the purpose of the partnership.").max(3000),
  collaborationMethods: z.array(z.enum(PARTNERSHIP_METHODS)).min(1, "Choose at least one way to work together."),
  location: z.enum(GHANA_REGIONS, { message: "Choose a Ghana region." }),
  startDate: z.enum(PARTNERSHIP_START_DATES, { message: "Choose an expected start date." }),
  beneficiaries: z.array(z.enum(PARTNERSHIP_BENEFICIARIES)).min(1, "Choose at least one beneficiary group."),
  expectedBeneficiaries: z.enum(PARTNERSHIP_BENEFICIARY_RANGES, { message: "Choose the expected number of beneficiaries." }),
  trainingCourses: z.array(z.enum(PARTNERSHIP_TRAINING)).min(1, "Choose at least one IT training area."),
  expectedMembers: z.enum(PARTNERSHIP_MEMBER_RANGES, { message: "Choose the expected first-year membership." }),
  contribution: z.string().trim().min(10, "Describe your organisation's contribution.").max(3000),
  expectations: z.string().trim().max(3000).optional().or(z.literal("")),
  agreement: z.enum(PARTNERSHIP_AGREEMENTS, { message: "Choose an agreement type." }),
  approvedBy: z.string().trim().max(120).optional().or(z.literal("")),
  approvedDate: dateOnly.optional().or(z.literal("")),
  declaration: z.literal("on", { message: "Confirm the declaration before submitting." }),
});

export const beneficiarySchema = z.object({ name, email, phone });

const optionalText = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer.`).optional().or(z.literal(""));
const optionalEmail = z.string().trim().toLowerCase().max(200).email("Enter a valid email address, or leave this blank.").optional().or(z.literal(""));
const optionalPhone = z.string().trim().regex(/^\+?[0-9][0-9\s-]{7,18}$/, "Enter a valid number, or leave this blank.").optional().or(z.literal(""));
const REGION_CHOICES = [...GHANA_REGIONS, "Outside Ghana"] as [string, ...string[]];
const PREFERRED_REGION_CHOICES = ["Any region", ...GHANA_REGIONS] as [string, ...string[]];

/**
 * The Foundation's Volunteer Application Form, sections A to G. The minimum age, the digital-skills
 * table and the declaration tick box are checked in the action, where the site settings are available.
 */
export const volunteerSchema = z
  .object({
    // Section A
    phone,
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth."),
    gender: z.enum(VOLUNTEER_GENDERS, { message: "Select an option." }),
    nationality: z.string().trim().min(2, "Enter your nationality.").max(80),
    address: z.string().trim().min(5, "Enter your residential address.").max(300),
    region: z.enum(REGION_CHOICES, { message: "Select your region." }),
    district: z.string().trim().min(2, "Enter your district or municipality.").max(120),
    community: z.string().trim().min(2, "Enter your community.").max(120),
    whatsapp: optionalPhone,
    // Section B
    qualification: z.enum(VOLUNTEER_QUALIFICATIONS, { message: "Select your highest qualification." }),
    institution: optionalText(200),
    course: optionalText(200),
    completionYear: z.string().trim().regex(/^(19|20)\d{2}$/, "Enter a four-digit year, for example 2019.").optional().or(z.literal("")),
    professionalQualification: optionalText(200),
    // Section C
    occupation: z.string().trim().min(2, "Enter your current occupation, or “None”.").max(150),
    employer: optionalText(200),
    yearsExperience: z.string().trim().regex(/^\d{1,2}$/, "Enter a number of years, for example 0 or 5."),
    previousExperience: optionalText(2000),
    expertise: z.array(z.enum(VOLUNTEER_EXPERTISE)),
    expertiseOther: optionalText(120),
    // Section D
    motivation: z.string().trim().min(10, "Tell us briefly why you want to volunteer (at least 10 characters).").max(2000),
    roleIds: z.array(z.coerce.number().int().positive()),
    assignmentOther: optionalText(120),
    serviceAreas: z.array(z.enum(VOLUNTEER_SERVICE_AREAS)).min(1, "Select at least one preferred area of service."),
    preferredRegion: z.enum(PREFERRED_REGION_CHOICES, { message: "Select a preferred region." }),
    availability: z.array(z.enum(VOLUNTEER_AVAILABILITY)).min(1, "Select your availability."),
    // Section F
    ref1Name: z.string().trim().min(2, "Enter the referee's name.").max(120),
    ref1Org: z.string().trim().min(2, "Enter the referee's organization.").max(200),
    ref1Phone: phone,
    ref1Email: optionalEmail,
    ref2Name: z.string().trim().min(2, "Enter the referee's name.").max(120),
    ref2Org: z.string().trim().min(2, "Enter the referee's organization.").max(200),
    ref2Phone: phone,
    ref2Email: optionalEmail,
    // Section G
    signature: z.string().trim().min(2, "Type your full name as your signature.").max(120),
  })
  .superRefine((v, ctx) => {
    const need = (field: string, message: string) => ctx.addIssue({ code: "custom", path: [field], message });
    if (v.qualification !== EQUIVALENT_EXPERIENCE) {
      if (!v.institution) need("institution", "Enter the name of the institution.");
      if (!v.course) need("course", "Enter your course of study.");
      if (!v.completionYear) need("completionYear", "Enter the year you completed.");
    }
    if (v.completionYear && Number(v.completionYear) > new Date().getUTCFullYear()) need("completionYear", "The year of completion cannot be in the future.");
    if (!v.expertise.length && !v.expertiseOther) need("expertise", "Select at least one area of expertise, or describe another.");
    if (!v.roleIds.length && !v.assignmentOther) need("roleIds", "Select at least one assignment, or describe another.");
    if (v.ref1Name.toLowerCase() === v.ref2Name.toLowerCase() || v.ref1Phone.replace(/\D/g, "") === v.ref2Phone.replace(/\D/g, "")) need("ref2Name", "Please give two different referees.");
  });

export const messageSchema = z.object({
  subject: z.string().trim().min(3, "Enter a subject.").max(150),
  body: z.string().trim().min(5, "Enter your message.").max(4000),
});

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export const invalid = (errors: Record<string, string>): FormState => ({ ok: false, message: "Please correct the highlighted fields and try again.", errors });

/** Accepts PNG, JPEG or WebP up to 2 MB, verified by file signature rather than the reported type. */
export async function readLogo(file: unknown): Promise<{ mime: string; data: string } | { error: string } | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > 2 * 1024 * 1024) return { error: "The logo must be 2 MB or smaller." };
  const buf = Buffer.from(await file.arrayBuffer());
  const hex = buf.subarray(0, 12).toString("hex");
  let mime: string | null = null;
  if (hex.startsWith("89504e470d0a1a0a")) mime = "image/png";
  else if (hex.startsWith("ffd8ff")) mime = "image/jpeg";
  else if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") mime = "image/webp";
  if (!mime) return { error: "The logo must be a PNG, JPG or WebP image." };
  return { mime, data: buf.toString("base64") };
}
