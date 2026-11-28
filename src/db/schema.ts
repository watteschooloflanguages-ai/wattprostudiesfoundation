import { boolean, date, index, integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true });

export type Role = "member" | "admin";
export type MembershipCategory = "bronze" | "affiliate" | "beneficiary";
export type FundingType = "paid" | "affiliate_funded" | "complimentary" | "sponsored";
export type MembershipStatus = "pending" | "active" | "expired" | "suspended" | "cancelled";
export type AffiliateStatus = "pending" | "approved" | "rejected";
export type PaymentStatus = "pending" | "success" | "failed";
export type VerifiedVia = "verify" | "webhook" | "demo";
export type ApplicationStatus = "pending" | "reviewing" | "accepted" | "rejected";
export type AccessStatus = "pending" | "approved" | "submitted" | "confirmed" | "rejected" | "suspended";
export type PlatformKey = "bonjour" | "watt_eschool";
export type VolunteerStatus = "pending" | "reviewing" | "approved" | "declined" | "inactive";
export type PartnershipStatus = "pending" | "reviewing" | "accepted" | "rejected";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  username: text("username").unique(),
  phone: text("phone"),
  passwordHash: text("password_hash"),
  role: text("role").$type<Role>().notNull().default("member"),
  smsConsent: boolean("sms_consent").notNull().default(false),
  smsConsentAt: ts("sms_consent_at"),
  lastLoginAt: ts("last_login_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    tokenHash: text("token_hash").notNull().unique(),
    userId: integer("user_id").notNull().references(() => users.id),
    expiresAt: ts("expires_at").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** One-time tokens for password reset and first-login invitations. Only the hash is stored. */
export const userTokens = pgTable("user_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  tokenHash: text("token_hash").notNull().unique(),
  purpose: text("purpose").$type<"reset" | "invite">().notNull(),
  expiresAt: ts("expires_at").notNull(),
  usedAt: ts("used_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const affiliates = pgTable("affiliates", {
  id: serial("id").primaryKey(),
  ownerUserId: integer("owner_user_id").notNull().unique().references(() => users.id),
  orgName: text("org_name").notNull(),
  orgType: text("org_type").notNull(),
  registrationNumber: text("registration_number").notNull(),
  location: text("location").notNull(),
  website: text("website"),
  orgPhone: text("org_phone").notNull(),
  logoMime: text("logo_mime"),
  logoData: text("logo_data"),
  directoryConsent: boolean("directory_consent").notNull().default(false),
  status: text("status").$type<AffiliateStatus>().notNull().default("pending"),
  reviewNote: text("review_note"),
  reviewedAt: ts("reviewed_at"),
  reviewedBy: integer("reviewed_by"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const memberships = pgTable(
  "memberships",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id),
    category: text("category").$type<MembershipCategory>().notNull(),
    fundingType: text("funding_type").$type<FundingType>().notNull().default("paid"),
    status: text("status").$type<MembershipStatus>().notNull().default("pending"),
    startsAt: ts("starts_at"),
    expiresAt: ts("expires_at"),
    /** For beneficiary memberships: the affiliate that enrolled the learner. */
    affiliateId: integer("affiliate_id").references(() => affiliates.id),
    grantReason: text("grant_reason"),
    reminderStage: text("reminder_stage"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("memberships_user_category_idx").on(t.userId, t.category), index("memberships_affiliate_idx").on(t.affiliateId)],
);

/** Membership fee payments only. Donations live in their own table and are never mixed in. */
export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    payerUserId: integer("payer_user_id").notNull().references(() => users.id),
    membershipId: integer("membership_id").notNull().references(() => memberships.id),
    category: text("category").$type<MembershipCategory>().notNull(),
    amountPesewas: integer("amount_pesewas").notNull(),
    currency: text("currency").notNull().default("GHS"),
    reference: text("reference").notNull().unique(),
    status: text("status").$type<PaymentStatus>().notNull().default("pending"),
    providerRef: text("provider_ref"),
    verifiedAt: ts("verified_at"),
    verifiedVia: text("verified_via").$type<VerifiedVia>(),
    note: text("note"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("payments_payer_idx").on(t.payerUserId)],
);

export const donations = pgTable("donations", {
  id: serial("id").primaryKey(),
  donorName: text("donor_name"),
  email: text("email").notNull(),
  amountPesewas: integer("amount_pesewas").notNull(),
  currency: text("currency").notNull().default("GHS"),
  reference: text("reference").notNull().unique(),
  status: text("status").$type<PaymentStatus>().notNull().default("pending"),
  providerRef: text("provider_ref"),
  verifiedAt: ts("verified_at"),
  verifiedVia: text("verified_via").$type<VerifiedVia>(),
  note: text("note"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const applicationOptions = pgTable("application_options", {
  id: serial("id").primaryKey(),
  label: text("label").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  /** False until the Foundation confirms the fee, certificate terms and eligibility. */
  confirmed: boolean("confirmed").notNull().default(false),
});

export const applications = pgTable("applications", {
  id: serial("id").primaryKey(),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  categories: text("categories").notNull(),
  courseNames: text("course_names").notNull(),
  institution: text("institution").notNull(),
  applicantStatus: text("applicant_status").$type<"student" | "staff">().notNull(),
  staffTitle: text("staff_title"),
  optionLabel: text("option_label").notNull(),
  consentAt: ts("consent_at").notNull(),
  status: text("status").$type<ApplicationStatus>().notNull().default("pending"),
  adminNotes: text("admin_notes"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/** Partnership proposals from organisations; independent from affiliate membership applications. */
export const partnerships = pgTable("partnerships", {
  id: serial("id").primaryKey(),
  organizationType: text("organization_type").notNull(),
  organization: text("organization").notNull(),
  organizationWebsite: text("organization_website"),
  contactTitle: text("contact_title").notNull(),
  contactName: text("contact_name").notNull(),
  contactEmail: text("contact_email").notNull(),
  contactWebsite: text("contact_website"),
  phone: text("phone").notNull(),
  purpose: text("purpose").notNull(),
  collaborationMethods: text("collaboration_methods").notNull(),
  location: text("location").notNull(),
  startDate: text("start_date").notNull(),
  beneficiaries: text("beneficiaries").notNull(),
  expectedBeneficiaries: text("expected_beneficiaries").notNull(),
  trainingCourses: text("training_courses").notNull(),
  expectedMembers: text("expected_members").notNull(),
  contribution: text("contribution").notNull(),
  expectations: text("expectations"),
  agreement: text("agreement").notNull(),
  approvedBy: text("approved_by"),
  approvedDate: date("approved_date"),
  declarationAt: ts("declaration_at").notNull(),
  status: text("status").$type<PartnershipStatus>().notNull().default("pending"),
  adminNotes: text("admin_notes"),
  reviewedAt: ts("reviewed_at"),
  reviewedBy: integer("reviewed_by"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/** One row per user AND platform. A decision on one platform never touches another. */
export const platformAccess = pgTable(
  "platform_access",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id),
    platform: text("platform").$type<PlatformKey>().notNull(),
    status: text("status").$type<AccessStatus>().notNull().default("pending"),
    memberNote: text("member_note"),
    adminNotes: text("admin_notes"),
    /** The learner's account identifier on the provider's platform, recorded by an administrator. */
    providerAccountRef: text("provider_account_ref"),
    providerConfirmedAt: ts("provider_confirmed_at"),
    requestedAt: ts("requested_at").notNull().defaultNow(),
    decidedAt: ts("decided_at"),
    decidedBy: integer("decided_by"),
  },
  (t) => [uniqueIndex("platform_access_user_platform_idx").on(t.userId, t.platform)],
);

export const messages = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    /** The member this conversation belongs to. */
    userId: integer("user_id").notNull().references(() => users.id),
    direction: text("direction").$type<"to_member" | "to_admin">().notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    senderUserId: integer("sender_user_id"),
    readAt: ts("read_at"),
    smsStatus: text("sms_status"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("messages_user_idx").on(t.userId)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const faqs = pgTable("faqs", {
  id: serial("id").primaryKey(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  published: boolean("published").notNull().default(true),
  /** True while the answer contains (or replaces) a claim the Foundation still has to confirm. */
  needsConfirmation: boolean("needs_confirmation").notNull().default(false),
  /** Wording from the previous website, kept for administrators to review. Never shown publicly. */
  legacyAnswer: text("legacy_answer"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  actorUserId: integer("actor_user_id"),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id"),
  detail: text("detail"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

/** Honest record of every email/SMS the site tried to send and what happened to it. */
export const outbox = pgTable("outbox", {
  id: serial("id").primaryKey(),
  channel: text("channel").$type<"email" | "sms">().notNull(),
  recipient: text("recipient").notNull(),
  subject: text("subject"),
  body: text("body").notNull(),
  status: text("status").notNull(),
  error: text("error"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: ts("window_start").notNull().defaultNow(),
  count: integer("count").notNull().default(0),
});

/** Ways a volunteer can offer to help. Editable by administrators; unconfirmed until the Foundation says the role is open. */
export const volunteerRoles = pgTable("volunteer_roles", {
  id: serial("id").primaryKey(),
  label: text("label").notNull(),
  description: text("description").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  confirmed: boolean("confirmed").notNull().default(false),
});

/**
 * One volunteer application per account, following the Foundation's Volunteer Application Form
 * (sections A to G). The applicant's name, telephone number and email address are on their account.
 * Volunteering is separate from membership, scholarship applications and learning-platform access:
 * an application never creates a membership or a payment.
 */
export const volunteers = pgTable("volunteers", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique().references(() => users.id),

  // Section A: personal information
  dateOfBirth: date("date_of_birth"),
  gender: text("gender"),
  nationality: text("nationality"),
  address: text("address"),
  region: text("region"),
  district: text("district"),
  community: text("community"),
  whatsapp: text("whatsapp"),

  // Section B: educational background
  qualification: text("qualification"),
  institution: text("institution"),
  course: text("course"),
  completionYear: integer("completion_year"),
  professionalQualification: text("professional_qualification"),

  // Section C: professional background
  occupation: text("occupation"),
  employer: text("employer"),
  yearsExperience: integer("years_experience"),
  previousExperience: text("previous_experience"),
  expertise: text("expertise"),

  // Section D: volunteer interest and availability ("areas" holds the preferred volunteer assignments)
  motivation: text("motivation").notNull(),
  areas: text("areas").notNull(),
  serviceAreas: text("service_areas"),
  preferredRegion: text("preferred_region"),
  availability: text("availability").notNull(),

  // Section E: digital skills and IT knowledge, e.g. "Computer Literacy: Advanced; Microsoft Office: Basic"
  digitalSkills: text("digital_skills"),

  // Section F: two professional or academic references
  ref1Name: text("ref1_name"),
  ref1Org: text("ref1_org"),
  ref1Phone: text("ref1_phone"),
  ref1Email: text("ref1_email"),
  ref2Name: text("ref2_name"),
  ref2Org: text("ref2_org"),
  ref2Phone: text("ref2_phone"),
  ref2Email: text("ref2_email"),

  // Section G: declaration. The typed signature, and when the declaration was agreed to.
  signatureName: text("signature_name"),
  consentAt: ts("consent_at").notNull(),

  // Review by the Foundation
  status: text("status").$type<VolunteerStatus>().notNull().default("pending"),
  adminNotes: text("admin_notes"),
  referencesCheckedAt: ts("references_checked_at"),
  safeguardingBriefedAt: ts("safeguarding_briefed_at"),
  reviewedAt: ts("reviewed_at"),
  reviewedBy: integer("reviewed_by"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),

  // Columns from the first version of the form. No longer written; kept so that no data is ever dropped.
  location: text("location"),
  skills: text("skills"),
  mode: text("mode"),
  learnerContact: boolean("learner_contact").notNull().default(false),
  link: text("link"),
  refereeName: text("referee_name"),
  refereeContact: text("referee_contact"),
  ageConfirmedAt: ts("age_confirmed_at"),
  conductAgreedAt: ts("conduct_agreed_at"),
});
