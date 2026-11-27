import {
  pgTable,
  serial,
  varchar,
  text,
  boolean,
  integer,
  timestamp,
  numeric,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    username: varchar("username", { length: 80 }).notNull().unique(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    phone: varchar("phone", { length: 40 }),
    passwordHash: text("password_hash").notNull(),
    role: varchar("role", { length: 20 }).notNull().default("member"), // 'member' | 'affiliate' | 'admin'
    smsConsent: boolean("sms_consent").notNull().default(false),
    smsConsentUpdatedAt: timestamp("sms_consent_updated_at"),
    mustSetPassword: boolean("must_set_password").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [index("users_role_idx").on(table.role)]
);

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    csrfToken: varchar("csrf_token", { length: 128 }).notNull(),
    rememberMe: boolean("remember_me").notNull().default(false),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("sessions_user_idx").on(table.userId)]
);

export const passwordTokens = pgTable(
  "password_tokens",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
    purpose: varchar("purpose", { length: 30 }).notNull(), // 'password_reset' | 'beneficiary_invite'
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("password_tokens_user_idx").on(table.userId)]
);

export const affiliates = pgTable(
  "affiliates",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    organisationName: varchar("organisation_name", { length: 200 }).notNull(),
    organisationType: varchar("organisation_type", { length: 100 }).notNull(), // 'ghanaian_ngo' | 'international_ngo_ghana' | 'district_cbo'
    registrationNumber: varchar("registration_number", { length: 120 }).notNull(),
    location: varchar("location", { length: 200 }).notNull(),
    website: varchar("website", { length: 255 }),
    logoPath: varchar("logo_path", { length: 255 }),
    organisationPhone: varchar("organisation_phone", { length: 40 }).notNull(),
    directoryConsent: boolean("directory_consent").notNull().default(false),
    approvalStatus: varchar("approval_status", { length: 30 }).notNull().default("pending"), // 'pending' | 'approved' | 'rejected'
    reviewNotes: text("review_notes"),
    reviewedBy: integer("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [index("affiliates_status_idx").on(table.approvalStatus)]
);

export const memberships = pgTable(
  "memberships",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: varchar("category", { length: 30 }).notNull(), // 'bronze' | 'affiliate' | 'beneficiary'
    fundingType: varchar("funding_type", { length: 30 }).notNull().default("paid"), // 'paid' | 'complimentary' | 'sponsored' | 'affiliate_funded'
    status: varchar("status", { length: 30 }).notNull().default("pending_payment"), // 'pending_payment' | 'active' | 'expired' | 'suspended' | 'cancelled'
    enrolledByAffiliateId: integer("enrolled_by_affiliate_id").references(() => affiliates.id, {
      onDelete: "set null",
    }),
    feeGhs: numeric("fee_ghs", { precision: 12, scale: 2 }).notNull().default("0.00"),
    startsAt: timestamp("starts_at"),
    expiresAt: timestamp("expires_at"),
    complimentaryReason: text("complimentary_reason"),
    grantedByAdminId: integer("granted_by_admin_id").references(() => users.id, {
      onDelete: "set null",
    }),
    renewalReminderSentAt: timestamp("renewal_reminder_sent_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("memberships_user_idx").on(table.userId),
    index("memberships_affiliate_idx").on(table.enrolledByAffiliateId),
    index("memberships_status_idx").on(table.status),
  ]
);

export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    reference: varchar("reference", { length: 120 }).notNull().unique(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    membershipId: integer("membership_id").references(() => memberships.id, {
      onDelete: "set null",
    }),
    affiliateId: integer("affiliate_id").references(() => affiliates.id, { onDelete: "set null" }),
    purpose: varchar("purpose", { length: 40 }).notNull(), // 'bronze_membership' | 'bronze_renewal' | 'affiliate_membership' | 'affiliate_renewal' | 'beneficiary_enrolment' | 'beneficiary_renewal'
    amountGhs: numeric("amount_ghs", { precision: 12, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 10 }).notNull().default("GHS"),
    status: varchar("status", { length: 30 }).notNull().default("pending"), // 'pending' | 'verified' | 'failed'
    provider: varchar("provider", { length: 30 }).notNull().default("paystack"),
    providerReference: varchar("provider_reference", { length: 160 }),
    providerStatus: varchar("provider_status", { length: 60 }),
    providerPayload: jsonb("provider_payload"),
    verifiedVia: varchar("verified_via", { length: 30 }),
    paidAt: timestamp("paid_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("payments_user_idx").on(table.userId),
    index("payments_status_idx").on(table.status),
  ]
);

export const donations = pgTable(
  "donations",
  {
    id: serial("id").primaryKey(),
    reference: varchar("reference", { length: 120 }).notNull().unique(),
    donorName: varchar("donor_name", { length: 160 }),
    donorEmail: varchar("donor_email", { length: 255 }).notNull(),
    amountGhs: numeric("amount_ghs", { precision: 12, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 10 }).notNull().default("GHS"),
    campaignSlug: varchar("campaign_slug", { length: 80 }).notNull().default("general"),
    message: text("message"),
    status: varchar("status", { length: 30 }).notNull().default("pending"), // 'pending' | 'verified' | 'failed'
    provider: varchar("provider", { length: 30 }).notNull().default("paystack"),
    providerReference: varchar("provider_reference", { length: 160 }),
    providerStatus: varchar("provider_status", { length: 60 }),
    providerPayload: jsonb("provider_payload"),
    verifiedVia: varchar("verified_via", { length: 30 }),
    paidAt: timestamp("paid_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [index("donations_status_idx").on(table.status)]
);

export const scholarshipApplications = pgTable(
  "scholarship_applications",
  {
    id: serial("id").primaryKey(),
    reference: varchar("reference", { length: 80 }).notNull().unique(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    phone: varchar("phone", { length: 40 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    courseCategories: jsonb("course_categories").$type<string[]>().notNull(),
    courseNames: text("course_names").notNull(),
    institution: varchar("institution", { length: 200 }).notNull(),
    applicantStatus: varchar("applicant_status", { length: 20 }).notNull(), // 'student' | 'staff'
    staffTitle: varchar("staff_title", { length: 140 }),
    subscriptionOption: varchar("subscription_option", { length: 220 }).notNull(),
    rulesAcknowledged: boolean("rules_acknowledged").notNull().default(false),
    reviewStatus: varchar("review_status", { length: 30 }).notNull().default("pending"), // 'pending' | 'reviewing' | 'accepted' | 'rejected'
    adminNotes: text("admin_notes"),
    reviewedBy: integer("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [index("applications_status_idx").on(table.reviewStatus)]
);

export const learningPlatformAccess = pgTable(
  "learning_platform_access",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    platformKey: varchar("platform_key", { length: 40 }).notNull(), // 'bonjour' | 'watt_eschool'
    status: varchar("status", { length: 30 }).notNull().default("pending"), // 'pending' | 'approved' | 'submitted' | 'confirmed' | 'rejected' | 'suspended'
    selectedCourses: text("selected_courses"),
    externalAccountEmail: varchar("external_account_email", { length: 255 }),
    adminNotes: text("admin_notes"),
    requestedAt: timestamp("requested_at").notNull().defaultNow(),
    approvedBy: integer("approved_by").references(() => users.id, { onDelete: "set null" }),
    approvedAt: timestamp("approved_at"),
    providerConfirmedBy: integer("provider_confirmed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    providerConfirmedAt: timestamp("provider_confirmed_at"),
    lastStudiedAt: timestamp("last_studied_at"),
    studySessionCount: integer("study_session_count").notNull().default(0),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("learning_access_user_platform_uidx").on(table.userId, table.platformKey),
    index("learning_access_status_idx").on(table.status),
  ]
);

export const messages = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    threadUserId: integer("thread_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    senderId: integer("sender_id").references(() => users.id, { onDelete: "set null" }),
    senderRole: varchar("sender_role", { length: 20 }).notNull(), // 'admin' | 'member'
    subject: varchar("subject", { length: 200 }).notNull(),
    body: text("body").notNull(),
    isReadByMember: boolean("is_read_by_member").notNull().default(false),
    isReadByAdmin: boolean("is_read_by_admin").notNull().default(false),
    smsRequested: boolean("sms_requested").notNull().default(false),
    smsStatus: varchar("sms_status", { length: 40 }).notNull().default("not_requested"), // 'not_requested' | 'sent' | 'skipped_no_consent' | 'not_configured' | 'failed'
    smsDetail: text("sms_detail"),
    emailStatus: varchar("email_status", { length: 40 }).notNull().default("not_requested"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("messages_thread_user_idx").on(table.threadUserId),
    index("messages_created_idx").on(table.createdAt),
  ]
);

export const siteSettings = pgTable("site_settings", {
  key: varchar("key", { length: 100 }).primaryKey(),
  value: jsonb("value").notNull(),
  description: text("description"),
  updatedBy: integer("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const faqItems = pgTable("faq_items", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  category: varchar("category", { length: 60 }).notNull().default("general"),
  showOnHome: boolean("show_on_home").notNull().default(false),
  needsConfirmation: boolean("needs_confirmation").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedBy: integer("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const contactInquiries = pgTable("contact_inquiries", {
  id: serial("id").primaryKey(),
  fullName: varchar("full_name", { length: 160 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 40 }),
  topic: varchar("topic", { length: 100 }).notNull(),
  message: text("message").notNull(),
  status: varchar("status", { length: 30 }).notNull().default("new"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const notificationLogs = pgTable(
  "notification_logs",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    channel: varchar("channel", { length: 20 }).notNull(), // 'email' | 'sms'
    recipient: varchar("recipient", { length: 255 }).notNull(),
    eventType: varchar("event_type", { length: 80 }).notNull(),
    subject: varchar("subject", { length: 200 }),
    bodyPreview: text("body_preview"),
    status: varchar("status", { length: 40 }).notNull(), // 'sent' | 'skipped_no_consent' | 'not_configured' | 'failed'
    providerDetail: text("provider_detail"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("notification_logs_user_idx").on(table.userId)]
);

export const studyGoals = pgTable(
  "study_goals",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    platformKey: varchar("platform_key", { length: 40 }).notNull(),
    courseTitle: varchar("course_title", { length: 200 }).notNull(),
    progressStatus: varchar("progress_status", { length: 30 }).notNull().default("in_progress"), // 'planned' | 'in_progress' | 'completed'
    notes: text("notes"),
    lastStudiedAt: timestamp("last_studied_at").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("study_goals_user_idx").on(table.userId)]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    actorId: integer("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorEmail: varchar("actor_email", { length: 255 }),
    action: varchar("action", { length: 100 }).notNull(),
    entityType: varchar("entity_type", { length: 60 }).notNull(),
    entityId: varchar("entity_id", { length: 80 }),
    details: jsonb("details"),
    ipAddress: varchar("ip_address", { length: 64 }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("audit_logs_created_idx").on(table.createdAt)]
);
