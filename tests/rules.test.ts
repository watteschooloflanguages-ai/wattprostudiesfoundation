import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { PARTNERSHIP_BENEFICIARIES, PARTNERSHIP_METHODS, PARTNERSHIP_ORG_TYPES, PARTNERSHIP_TRAINING, PRIMARY_NAV } from "@/lib/content";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  ageOn,
  canEnrolBeneficiaries,
  canOpenPlatform,
  computePeriod,
  dashboardLinksFor,
  directoryVisible,
  effectiveStatus,
  formatGhs,
  normalizeGhPhone,
  passwordProblem,
  reminderStageFor,
  renderTemplate,
  safeNextPath,
  summariseMoney,
  toPesewas,
  validateAccessDecision,
  validateDonationAmount,
  validateVolunteerDecision,
  verifyPaystackSignature,
} from "@/lib/rules";
import { SETTING_DEFAULTS } from "@/lib/settings";
import { applicationSchema, partnershipSchema, volunteerSchema } from "@/lib/validation";

const d = (iso: string) => new Date(iso);
const future = new Date(Date.now() + 90 * 86400000);
const past = new Date(Date.now() - 86400000);

describe("navigation", () => {
  it("keeps the fixed primary order and has no Donate item in the menu", () => {
    expect(PRIMARY_NAV.map((n) => n.label)).toEqual(["Home", "About Us", "Training Partner", "Partnerships", "Application", "Join Membership", "Contact Us"]);
    expect(PRIMARY_NAV.some((n) => /donate/i.test(n.label))).toBe(false);
  });

  it("shows only the dashboards that fit the signed-in user", () => {
    expect(dashboardLinksFor({ role: "member", affiliateId: null }).map((l) => l.label)).toEqual(["Member-Dashboard"]);
    expect(dashboardLinksFor({ role: "member", affiliateId: 4 }).map((l) => l.label)).toEqual(["Member-Dashboard", "Affiliate-Dashboard"]);
    expect(dashboardLinksFor({ role: "admin", affiliateId: null }).map((l) => l.label)).toEqual(["Admin-Dashboard"]);
  });

  it("only returns visitors to their own dashboards after login", () => {
    expect(safeNextPath("/dashboard/affiliate")).toBe("/dashboard/affiliate");
    expect(safeNextPath("/admin?tab=members")).toBe("/admin?tab=members");
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil", "/donate", "/administrator", "", null]) expect(safeNextPath(bad)).toBeNull();
  });
});

describe("settings and money", () => {
  it("ships the documented local defaults", () => {
    expect(SETTING_DEFAULTS.bronze_fee).toBe("60.00");
    expect(SETTING_DEFAULTS.affiliate_fee).toBe("500.00");
    expect(SETTING_DEFAULTS.beneficiary_fee).toBe("60.00");
    expect(SETTING_DEFAULTS.whatsapp_number).toBe("233201255448");
  });

  it("parses and formats cedi amounts exactly", () => {
    expect(toPesewas("60")).toBe(6000);
    expect(toPesewas("60.5")).toBe(6050);
    expect(toPesewas("1,000.00")).toBe(100000);
    expect(toPesewas("0.07")).toBe(7);
    for (const bad of ["", "abc", "-5", "1.999", "1e3"]) expect(toPesewas(bad)).toBeNull();
    expect(formatGhs(6000)).toBe("GHS 60.00");
  });

  it("enforces the donation minimum and maximum", () => {
    expect(validateDonationAmount("1", 100, 100000000)).toEqual({ pesewas: 100 });
    expect(validateDonationAmount("1000000", 100, 100000000)).toEqual({ pesewas: 100000000 });
    expect(validateDonationAmount("0.99", 100, 100000000)).toHaveProperty("error");
    expect(validateDonationAmount("1000000.01", 100, 100000000)).toHaveProperty("error");
    expect(validateDonationAmount("lots", 100, 100000000)).toHaveProperty("error");
  });

  it("never counts donations, failed or pending payments as membership revenue", () => {
    const totals = summariseMoney(
      [{ status: "success", amountPesewas: 6000 }, { status: "pending", amountPesewas: 6000 }, { status: "failed", amountPesewas: 50000 }],
      [{ status: "success", amountPesewas: 10000 }, { status: "pending", amountPesewas: 99900 }],
    );
    expect(totals).toEqual({ membershipRevenuePesewas: 6000, donationTotalPesewas: 10000 });
  });

  it("fills FAQ placeholders from settings and leaves unknown ones alone", () => {
    expect(renderTemplate("Fee: {{bronze_fee}} {{ unknown }}", { bronze_fee: "GHS 60.00" })).toBe("Fee: GHS 60.00 {{ unknown }}");
  });
});

describe("partnership proposal validation", () => {
  const proposal = {
    organizationType: PARTNERSHIP_ORG_TYPES[0],
    organization: "Community School",
    organizationWebsite: "https://school.example",
    contactTitle: "Dr.",
    contactName: "Ama Mensah",
    contactEmail: "ama@example.test",
    contactWebsite: "",
    phone: "+233 24 000 0000",
    purpose: "Work together to increase access to IT training.",
    collaborationMethods: [PARTNERSHIP_METHODS[0]],
    location: "Greater Accra",
    startDate: "Within 3 months",
    beneficiaries: [PARTNERSHIP_BENEFICIARIES[0]],
    expectedBeneficiaries: "50 – 100",
    trainingCourses: [PARTNERSHIP_TRAINING[0]],
    expectedMembers: "50 – 100",
    contribution: "We will provide venues and coordinate local learners.",
    expectations: "",
    agreement: "A memorandum of understanding",
    approvedBy: "",
    approvedDate: "",
    declaration: "on",
  };

  it("accepts a complete proposal and rejects missing selections or malformed dates", () => {
    expect(partnershipSchema.safeParse(proposal).success).toBe(true);
    expect(partnershipSchema.safeParse({ ...proposal, beneficiaries: [] }).success).toBe(false);
    expect(partnershipSchema.safeParse({ ...proposal, approvedDate: "not-a-date" }).success).toBe(false);
    expect(partnershipSchema.safeParse({ ...proposal, approvedDate: "2025-02-31" }).success).toBe(false);
    expect(partnershipSchema.safeParse({ ...proposal, declaration: "" }).success).toBe(false);
  });
});

describe("membership periods", () => {
  it("calendar policy: a new membership runs to the end of the membership year", () => {
    const p = computePeriod({ policy: "calendar_year", commencement: "01-01", now: d("2026-11-26T10:00:00Z") });
    expect(p.startsAt.toISOString()).toBe("2026-11-26T10:00:00.000Z");
    expect(p.expiresAt.toISOString()).toBe("2026-12-31T23:59:59.000Z");
  });

  it("calendar policy: renewing an unexpired term adds the whole next year", () => {
    const p = computePeriod({ policy: "calendar_year", commencement: "01-01", now: d("2026-12-10T00:00:00Z"), currentExpiry: d("2026-12-31T23:59:59Z") });
    expect(p.expiresAt.toISOString()).toBe("2027-12-31T23:59:59.000Z");
  });

  it("calendar policy: respects a configured commencement date", () => {
    const p = computePeriod({ policy: "calendar_year", commencement: "09-01", now: d("2026-03-15T00:00:00Z") });
    expect(p.expiresAt.toISOString()).toBe("2026-08-31T23:59:59.000Z");
  });

  it("anniversary policy: one year from payment, or added to an unexpired term", () => {
    const fresh = computePeriod({ policy: "anniversary", commencement: "01-01", now: d("2026-03-15T00:00:00Z") });
    expect(fresh.expiresAt.toISOString()).toBe("2027-03-15T00:00:00.000Z");
    const early = computePeriod({ policy: "anniversary", commencement: "01-01", now: d("2026-03-01T00:00:00Z"), currentExpiry: d("2026-03-15T00:00:00Z") });
    expect(early.expiresAt.toISOString()).toBe("2027-03-15T00:00:00.000Z");
    const lapsed = computePeriod({ policy: "anniversary", commencement: "01-01", now: d("2026-06-01T00:00:00Z"), currentExpiry: d("2026-03-15T00:00:00Z") });
    expect(lapsed.expiresAt.toISOString()).toBe("2027-06-01T00:00:00.000Z");
  });

  it("treats an 'active' membership as expired once its date has passed", () => {
    expect(effectiveStatus({ status: "active", expiresAt: past })).toBe("expired");
    expect(effectiveStatus({ status: "active", expiresAt: future })).toBe("active");
    expect(effectiveStatus({ status: "suspended", expiresAt: future })).toBe("suspended");
  });

  it("sends each reminder stage in order and never before the window opens", () => {
    expect(reminderStageFor(45, 30)).toBeNull();
    expect(reminderStageFor(30, 30)).toBe("d30");
    expect(reminderStageFor(7, 30)).toBe("d7");
    expect(reminderStageFor(1, 30)).toBe("d1");
    expect(reminderStageFor(0, 30)).toBe("expired");
  });
});

describe("affiliate rules", () => {
  const active = { status: "active", expiresAt: future };
  it("blocks beneficiary enrolment until the affiliate is approved AND has an active membership", () => {
    expect(canEnrolBeneficiaries(null, null).allowed).toBe(false);
    expect(canEnrolBeneficiaries({ status: "pending" }, active).allowed).toBe(false);
    expect(canEnrolBeneficiaries({ status: "rejected" }, active).allowed).toBe(false);
    expect(canEnrolBeneficiaries({ status: "approved" }, null).allowed).toBe(false);
    expect(canEnrolBeneficiaries({ status: "approved" }, { status: "pending", expiresAt: null }).allowed).toBe(false);
    expect(canEnrolBeneficiaries({ status: "approved" }, { status: "suspended", expiresAt: future }).allowed).toBe(false);
    expect(canEnrolBeneficiaries({ status: "approved" }, { status: "active", expiresAt: past }).allowed).toBe(false);
    expect(canEnrolBeneficiaries({ status: "approved" }, active)).toEqual({ allowed: true, reason: "" });
  });

  it("gives a reason whenever enrolment is blocked", () => {
    expect(canEnrolBeneficiaries({ status: "pending" }, null).reason).toMatch(/reviewed/);
    expect(canEnrolBeneficiaries({ status: "approved" }, { status: "active", expiresAt: past }).reason).toMatch(/expired/);
  });

  it("lists an organisation publicly only with consent, approval and an active membership", () => {
    expect(directoryVisible({ status: "approved", directoryConsent: true }, active)).toBe(true);
    expect(directoryVisible({ status: "approved", directoryConsent: false }, active)).toBe(false);
    expect(directoryVisible({ status: "pending", directoryConsent: true }, active)).toBe(false);
    expect(directoryVisible({ status: "approved", directoryConsent: true }, { status: "active", expiresAt: past })).toBe(false);
    expect(directoryVisible({ status: "approved", directoryConsent: true }, null)).toBe(false);
  });
});

describe("learning-platform access", () => {
  it("only a confirmed record can open a platform", () => {
    for (const status of ["pending", "approved", "submitted", "rejected", "suspended"]) expect(canOpenPlatform({ status })).toBe(false);
    expect(canOpenPlatform({ status: "confirmed" })).toBe(true);
    expect(canOpenPlatform(undefined)).toBe(false);
  });

  it("requires provider confirmation and an account reference before 'confirmed'", () => {
    expect(validateAccessDecision("confirmed", { providerConfirmed: false, providerAccountRef: "learner@example.com" })).toBeTruthy();
    expect(validateAccessDecision("confirmed", { providerConfirmed: true, providerAccountRef: " " })).toBeTruthy();
    expect(validateAccessDecision("confirmed", { providerConfirmed: true, providerAccountRef: "learner@example.com" })).toBeNull();
    expect(validateAccessDecision("approved", { providerConfirmed: false })).toBeNull();
    expect(validateAccessDecision("made-up", { providerConfirmed: true })).toBeTruthy();
  });
});

describe("payments and security", () => {
  it("accepts only correctly signed Paystack webhooks", () => {
    const secret = "sk_test_example_only";
    const body = JSON.stringify({ event: "charge.success", data: { reference: "MEM-ABC" } });
    const signature = createHmac("sha512", secret).update(body).digest("hex");
    expect(verifyPaystackSignature(body, signature, secret)).toBe(true);
    expect(verifyPaystackSignature(`${body} `, signature, secret)).toBe(false);
    expect(verifyPaystackSignature(body, signature, "sk_test_other")).toBe(false);
    expect(verifyPaystackSignature(body, "", secret)).toBe(false);
    expect(verifyPaystackSignature(body, null, secret)).toBe(false);
    expect(verifyPaystackSignature(body, signature, undefined)).toBe(false);
  });

  it("hashes passwords with a salt and verifies them", async () => {
    const one = await hashPassword("Learning2026");
    const two = await hashPassword("Learning2026");
    expect(one).not.toBe(two);
    expect(one).not.toContain("Learning2026");
    expect(await verifyPassword("Learning2026", one)).toBe(true);
    expect(await verifyPassword("learning2026", one)).toBe(false);
    expect(await verifyPassword("anything", null)).toBe(false);
    expect(await verifyPassword("anything", "not-a-hash")).toBe(false);
  });

  it("applies the password policy", () => {
    expect(passwordProblem("short1")).toBeTruthy();
    expect(passwordProblem("allletters")).toBeTruthy();
    expect(passwordProblem("12345678")).toBeTruthy();
    expect(passwordProblem("Learning2026")).toBeNull();
  });

  it("normalises Ghanaian phone numbers for SMS", () => {
    expect(normalizeGhPhone("024 323 9497")).toBe("233243239497");
    expect(normalizeGhPhone("+233 20 125 5448")).toBe("233201255448");
    expect(normalizeGhPhone("12345")).toBeNull();
    expect(normalizeGhPhone(null)).toBeNull();
  });
});

describe("application form validation", () => {
  const base = { fullName: "Ama Mensah", phone: "024 323 9497", email: "Ama@Example.com", categories: ["Cybersecurity", "Artificial Intelligence"], courseNames: "Network security", institution: "None", applicantStatus: "student", optionId: "2", consent: "on" };

  it("accepts a complete student application with several categories and 'None' as institution", () => {
    const parsed = applicationSchema.safeParse(base);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.email).toBe("ama@example.com");
  });

  it("requires a staff title for staff applicants", () => {
    expect(applicationSchema.safeParse({ ...base, applicantStatus: "staff" }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...base, applicantStatus: "staff", staffTitle: "ICT Tutor" }).success).toBe(true);
  });

  it("requires consent, at least one category and a known category", () => {
    expect(applicationSchema.safeParse({ ...base, consent: "" }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...base, categories: [] }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...base, categories: ["Astrology"] }).success).toBe(false);
  });
});

describe("volunteer approval", () => {
  const none = { referencesChecked: false, safeguardingBriefed: false };
  it("needs both references checked and the safeguarding requirements met, for every volunteer", () => {
    expect(validateVolunteerDecision("approved", none, true)).toMatch(/references/);
    expect(validateVolunteerDecision("approved", { referencesChecked: true, safeguardingBriefed: false }, true)).toMatch(/safeguarding/);
    expect(validateVolunteerDecision("approved", { referencesChecked: false, safeguardingBriefed: true }, true)).toMatch(/references/);
    expect(validateVolunteerDecision("approved", { referencesChecked: true, safeguardingBriefed: true }, true)).toBeNull();
  });

  it("other statuses never need the checks, and unknown statuses are refused", () => {
    for (const status of ["pending", "reviewing", "declined", "inactive"]) expect(validateVolunteerDecision(status, none, true)).toBeNull();
    expect(validateVolunteerDecision("hired", none, true)).toBeTruthy();
  });

  it("the checks can be switched off by the Foundation in Settings", () => {
    expect(validateVolunteerDecision("approved", none, false)).toBeNull();
  });
});

describe("volunteer application form", () => {
  const form = {
    phone: "024 000 0000", dateOfBirth: "1996-04-12", gender: "Female", nationality: "Ghanaian", address: "12 Test Street, Adenta", region: "Greater Accra", district: "Adentan Municipal", community: "Adenta", whatsapp: "",
    qualification: "Bachelor's Degree", institution: "University of Ghana", course: "Information Technology", completionYear: "2019", professionalQualification: "",
    occupation: "Teacher", employer: "", yearsExperience: "4", previousExperience: "", expertise: ["Education"], expertiseOther: "",
    motivation: "I want to help my community.", roleIds: ["3"], assignmentOther: "", serviceAreas: ["Rural Communities"], preferredRegion: "Any region", availability: ["Part-time", "Weekends"],
    ref1Name: "Referee One", ref1Org: "A School", ref1Phone: "0240000001", ref1Email: "", ref2Name: "Referee Two", ref2Org: "An NGO", ref2Phone: "0240000002", ref2Email: "Two@Example.com", signature: "Ama Mensah",
  };
  const fails = (changes: Record<string, unknown>) => !volunteerSchema.safeParse({ ...form, ...changes }).success;

  it("accepts a complete form", () => {
    const parsed = volunteerSchema.safeParse(form);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data).toMatchObject({ roleIds: [3], ref2Email: "two@example.com", availability: ["Part-time", "Weekends"] });
  });

  it("needs institution, course and year for an academic qualification, but not for equivalent professional experience", () => {
    expect(fails({ institution: "" })).toBe(true);
    expect(fails({ course: "" })).toBe(true);
    expect(fails({ completionYear: "" })).toBe(true);
    expect(fails({ completionYear: String(new Date().getUTCFullYear() + 1) })).toBe(true);
    expect(fails({ qualification: "Equivalent Professional Experience", institution: "", course: "", completionYear: "" })).toBe(false);
    expect(fails({ qualification: "Secondary school" })).toBe(true);
  });

  it("needs an assignment, an area of expertise, an area of service and availability (an 'Other' entry counts)", () => {
    expect(fails({ roleIds: [] })).toBe(true);
    expect(fails({ roleIds: [], assignmentOther: "Translation" })).toBe(false);
    expect(fails({ expertise: [] })).toBe(true);
    expect(fails({ expertise: [], expertiseOther: "Law" })).toBe(false);
    expect(fails({ serviceAreas: [] })).toBe(true);
    expect(fails({ availability: [] })).toBe(true);
    expect(fails({ availability: ["Evenings"] })).toBe(true);
  });

  it("needs two different referees and a typed signature", () => {
    expect(fails({ ref2Name: "referee one" })).toBe(true);
    expect(fails({ ref2Phone: "024 000 0001" })).toBe(true);
    expect(fails({ ref2Org: "" })).toBe(true);
    expect(fails({ ref1Email: "not-an-email" })).toBe(true);
    expect(fails({ signature: "" })).toBe(true);
    expect(fails({ region: "Atlantis" })).toBe(true);
  });

  it("works out age from the date of birth", () => {
    const today = new Date("2026-11-27T12:00:00Z");
    expect(ageOn("2008-11-27", today)).toBe(18);
    expect(ageOn("2008-11-28", today)).toBe(17);
    expect(ageOn("1996-04-12", today)).toBe(30);
    expect(ageOn("2027-01-01", today)).toBeNull();
    expect(ageOn("1996-02-31", today)).toBeNull();
    expect(ageOn("not a date", today)).toBeNull();
  });
});
