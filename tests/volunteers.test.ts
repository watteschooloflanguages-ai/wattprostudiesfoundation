import { and, eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db, pool } from "@/db";
import { auditLog, memberships, messages, outbox, payments, users, volunteerRoles, volunteers } from "@/db/schema";
import { seedEssentials } from "@/lib/bootstrap";
import { overviewMetrics, reviewVolunteer, submitVolunteerApplication, withdrawVolunteer, type VolunteerInput } from "@/lib/services";

delete process.env.SMTP_HOST;
const tag = `v${Date.now().toString(36)}`;
const ids: number[] = [];

/** A complete Volunteer Application Form, sections A to G. */
const application: VolunteerInput = {
  dateOfBirth: "1996-04-12", gender: "Female", nationality: "Ghanaian", address: "12 Test Street", region: "Greater Accra", district: "Adentan Municipal", community: "Adenta", whatsapp: null,
  qualification: "Bachelor's Degree", institution: "Test University", course: "Information Technology", completionYear: 2019, professionalQualification: null,
  occupation: "Teacher", employer: null, yearsExperience: 4, previousExperience: "Coordinated a reading club.", expertise: ["Education", "Information Technology"],
  motivation: "I want to help my community access digital learning.", assignments: ["Community Mobilization", "Beneficiary Recruitment"], serviceAreas: ["Rural Communities"], preferredRegion: "Any region", availability: ["Part-time", "Weekends"],
  digitalSkills: { "Computer Literacy": "Advanced", "Microsoft Office": "Intermediate", "IT Support": "None" },
  references: [
    { name: "Test Referee One", organisation: "Test School", phone: "0240000001", email: null },
    { name: "Test Referee Two", organisation: "Test NGO", phone: "0240000002", email: "two@test.invalid" },
  ],
  signatureName: "Test Volunteer",
};

async function person(name: string, role: "member" | "admin" = "member") {
  const [u] = await db.insert(users).values({ name: `Test ${name}`, email: `${name}.${tag}@test.invalid`, role }).returning();
  ids.push(u.id);
  return u;
}

beforeAll(async () => {
  await seedEssentials();
});

afterAll(async () => {
  await db.delete(volunteers).where(inArray(volunteers.userId, ids));
  await db.delete(messages).where(inArray(messages.userId, ids));
  await db.delete(auditLog).where(inArray(auditLog.actorUserId, ids));
  await db.delete(users).where(inArray(users.id, ids));
  await db.delete(outbox).where(like(outbox.recipient, `%.${tag}@test.invalid`));
  await pool.end();
});

describe("volunteer programme set-up", () => {
  it("offers the eight assignments from the Foundation's application form, and hides the earlier placeholders", async () => {
    const shown = (await db.select().from(volunteerRoles).where(and(eq(volunteerRoles.active, true), eq(volunteerRoles.confirmed, true)))).map((r) => r.label);
    for (const assignment of ["Community Mobilization", "Membership Recruitment", "Beneficiary Recruitment", "Digital Education Promotion", "School and Institutional Engagement", "Corporate Partnership Development", "Project Management", "Monitoring and Evaluation"]) {
      expect(shown).toContain(assignment);
    }
    const placeholders = await db.select().from(volunteerRoles).where(inArray(volunteerRoles.label, ["IT training support", "Mentoring and career guidance", "Fundraising and partnerships"]));
    expect(placeholders.every((r) => !r.active || r.confirmed)).toBe(true);
  });
});

describe("volunteer application", () => {
  it("stores every section of the form, without creating a membership or a payment", async () => {
    const volunteer = await person("vol");
    const before = await overviewMetrics();
    const result = await submitVolunteerApplication(volunteer.id, application);
    expect(result.ok).toBe(true);

    const [row] = await db.select().from(volunteers).where(eq(volunteers.userId, volunteer.id));
    expect(row.status).toBe("pending");
    expect(row).toMatchObject({ dateOfBirth: "1996-04-12", gender: "Female", nationality: "Ghanaian", region: "Greater Accra", district: "Adentan Municipal", community: "Adenta" });
    expect(row).toMatchObject({ qualification: "Bachelor's Degree", institution: "Test University", course: "Information Technology", completionYear: 2019 });
    expect(row).toMatchObject({ occupation: "Teacher", yearsExperience: 4, expertise: "Education; Information Technology" });
    expect(row).toMatchObject({ areas: "Community Mobilization; Beneficiary Recruitment", serviceAreas: "Rural Communities", preferredRegion: "Any region", availability: "Part-time; Weekends" });
    expect(row.digitalSkills).toBe("Computer Literacy: Advanced; Microsoft Office: Intermediate; IT Support: None");
    expect(row).toMatchObject({ ref1Name: "Test Referee One", ref1Org: "Test School", ref1Phone: "0240000001", ref1Email: null, ref2Name: "Test Referee Two", ref2Email: "two@test.invalid" });
    expect(row.signatureName).toBe("Test Volunteer");
    expect(row.consentAt).toBeInstanceOf(Date);

    expect(await db.select().from(memberships).where(eq(memberships.userId, volunteer.id))).toHaveLength(0);
    expect(await db.select().from(payments).where(eq(payments.payerUserId, volunteer.id))).toHaveLength(0);
    const after = await overviewMetrics();
    expect(after.pendingVolunteers).toBe(before.pendingVolunteers + 1);
    expect(after.membershipRevenuePesewas).toBe(before.membershipRevenuePesewas);

    // One application per account.
    expect((await submitVolunteerApplication(volunteer.id, application)).ok).toBe(false);
    expect(await db.select().from(volunteers).where(eq(volunteers.userId, volunteer.id))).toHaveLength(1);
  });

  it("cannot be approved until both references are checked and safeguarding requirements are met", async () => {
    const admin = await person("voladmin", "admin");
    const volunteer = await person("vol2");
    const submitted = await submitVolunteerApplication(volunteer.id, application);
    if (!submitted.ok) throw new Error(submitted.error);
    const base = { adminId: admin.id, volunteerId: submitted.volunteerId, adminNotes: null };

    expect((await reviewVolunteer({ ...base, status: "reviewing", referencesChecked: false, safeguardingBriefed: false })).ok).toBe(true);
    expect((await reviewVolunteer({ ...base, status: "approved", referencesChecked: false, safeguardingBriefed: false })).ok).toBe(false);
    expect((await reviewVolunteer({ ...base, status: "approved", referencesChecked: true, safeguardingBriefed: false })).ok).toBe(false);
    expect((await reviewVolunteer({ ...base, status: "approved", referencesChecked: false, safeguardingBriefed: true })).ok).toBe(false);
    let [row] = await db.select().from(volunteers).where(eq(volunteers.id, submitted.volunteerId));
    expect(row.status).toBe("reviewing"); // a refused approval changes nothing
    expect(row.referencesCheckedAt).toBeNull();

    expect((await reviewVolunteer({ ...base, status: "approved", referencesChecked: true, safeguardingBriefed: true, adminNotes: "Placed in Adenta." })).ok).toBe(true);
    [row] = await db.select().from(volunteers).where(eq(volunteers.id, submitted.volunteerId));
    expect(row.status).toBe("approved");
    expect(row.referencesCheckedAt).not.toBeNull();
    expect(row.safeguardingBriefedAt).not.toBeNull();
    expect(row.reviewedBy).toBe(admin.id);

    // Removing a check while leaving the volunteer approved is refused too.
    expect((await reviewVolunteer({ ...base, status: "approved", referencesChecked: true, safeguardingBriefed: false })).ok).toBe(false);

    const inbox = await db.select().from(messages).where(eq(messages.userId, volunteer.id));
    expect(inbox.some((m) => m.subject === "Your volunteer application: approved")).toBe(true);
    expect(inbox.some((m) => m.body.includes("Placed in Adenta"))).toBe(false); // private notes never reach the volunteer
    expect(inbox.some((m) => /unpaid/i.test(m.body))).toBe(false); // the Foundation has not said whether placements carry an allowance
    const log = await db.select().from(auditLog).where(eq(auditLog.actorUserId, admin.id));
    expect(log.some((l) => l.action === "volunteer.reviewed" && l.detail?.includes("reviewing → approved"))).toBe(true);
  });

  it("can be withdrawn and submitted again, which starts a fresh review", async () => {
    const admin = await person("voladmin3", "admin");
    const volunteer = await person("vol4");
    const submitted = await submitVolunteerApplication(volunteer.id, application);
    if (!submitted.ok) throw new Error(submitted.error);
    await reviewVolunteer({ adminId: admin.id, volunteerId: submitted.volunteerId, status: "approved", adminNotes: null, referencesChecked: true, safeguardingBriefed: true });

    expect((await withdrawVolunteer(volunteer.id)).ok).toBe(true);
    expect((await withdrawVolunteer(volunteer.id)).ok).toBe(false);
    let [row] = await db.select().from(volunteers).where(eq(volunteers.userId, volunteer.id));
    expect(row.status).toBe("inactive");

    expect((await submitVolunteerApplication(volunteer.id, { ...application, availability: ["Full-time"], preferredRegion: "Volta" })).ok).toBe(true);
    [row] = await db.select().from(volunteers).where(eq(volunteers.userId, volunteer.id));
    expect(row.status).toBe("pending");
    expect(row.availability).toBe("Full-time");
    expect(row.preferredRegion).toBe("Volta");
    expect(row.referencesCheckedAt).toBeNull(); // earlier checks are not carried over
    expect(row.safeguardingBriefedAt).toBeNull();

    // An unsuccessful applicant is asked to contact the Foundation rather than re-submitting.
    await reviewVolunteer({ adminId: admin.id, volunteerId: row.id, status: "declined", adminNotes: null, referencesChecked: false, safeguardingBriefed: false });
    expect((await submitVolunteerApplication(volunteer.id, application)).ok).toBe(false);
  });
});
