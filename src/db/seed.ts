import { db } from "@/db";
import {
  affiliates,
  auditLogs,
  donations,
  faqItems,
  learningPlatformAccess,
  memberships,
  messages,
  payments,
  scholarshipApplications,
  siteSettings,
  studyGoals,
  users,
} from "@/db/schema";
import { DEFAULT_SITE_SETTINGS } from "@/lib/settings";
import { hashPassword } from "@/lib/security";
import { count } from "drizzle-orm";

const INITIAL_FAQS = [
  {
    slug: "what-is-foundation",
    question: "What is Nana Bene I Foundation?",
    answer:
      "Nana Bene I IT Foundation is a Ghanaian nonprofit initiative focused on widening access to digital education, practical technology training, and career pathways for underserved learners — especially girls, young people, and persons with disabilities — across fields such as cybersecurity, artificial intelligence, software development, data analytics, and infrastructure and cloud.",
    category: "About",
    showOnHome: false,
    needsConfirmation: false,
    sortOrder: 1,
  },
  {
    slug: "types-of-projects",
    question: "What types of projects does the Foundation do?",
    answer:
      "Based on existing Foundation materials (subject to Foundation confirmation), activities focus on three areas: (1) IT career training sponsorship and learning pathways for Ghanaian youth, especially girls and persons with disabilities; (2) supporting community IT training hubs in underserved areas; and (3) assisting with IT training logistics such as computers, accessories, and projectors.",
    category: "About",
    showOnHome: false,
    needsConfirmation: true,
    sortOrder: 2,
  },
  {
    slug: "what-does-nana-beneh-stand-for",
    question: "What does “Nana Bene I” stand for?",
    answer:
      "Existing site materials note that “Nana Bene I” is the stool name associated with the Foundation’s founder from Atuna in the Jaman South Municipality of the Bono Region of Ghana. [Editable draft — please confirm wording with Foundation leadership before publication.]",
    category: "About",
    showOnHome: false,
    needsConfirmation: true,
    sortOrder: 3,
  },
  {
    slug: "who-started-foundation",
    question: "Who started the Foundation, and when?",
    answer:
      "Existing site text notes that the Foundation was initiated in December 2025 by WATT Fiedin Adams to widen IT career training opportunities for underserved youth, girls, and persons with disabilities. [Editable draft — founder biography, dates, and inspiration wording should be confirmed by the Foundation before publication.]",
    category: "About",
    showOnHome: false,
    needsConfirmation: true,
    sortOrder: 4,
  },
  {
    slug: "how-is-foundation-funded",
    question: "How is the Foundation funded?",
    answer:
      "The Foundation welcomes voluntary donations from individuals, partner organisations, community groups, and institutional supporters, alongside annual membership fees. Existing draft copy references an approximate 80% private-funding mix and community contributions — please confirm exact funding sources and percentages with the Foundation before publication.",
    category: "Funding & Donations",
    showOnHome: false,
    needsConfirmation: true,
    sortOrder: 5,
  },
  {
    slug: "is-foundation-ngo",
    question: "Is the Foundation a non-governmental organisation?",
    answer:
      "Existing Foundation text states that the Foundation operates independently and is not formally affiliated with any government, denomination, or corporation, while maintaining constructive working relationships with partners. [Please confirm official Ghanaian NGO registration details with the Foundation before publication.]",
    category: "About",
    showOnHome: false,
    needsConfirmation: true,
    sortOrder: 6,
  },
  {
    slug: "support-youth-pwd",
    question: "How does the Foundation support Ghanaian youth and persons with disabilities?",
    answer:
      "The Foundation works with training partners and community affiliates to widen access to practical technology courses, mentorship, and inclusive online learning pathways in cybersecurity, artificial intelligence, software development, data analytics, and cloud infrastructure so learners can build skills for modern work.",
    category: "Programmes",
    showOnHome: false,
    needsConfirmation: false,
    sortOrder: 7,
  },
  {
    slug: "share-of-donations",
    question: "What share of donations supports learners directly?",
    answer:
      "Existing draft materials state a target of directing 80% of raised funds in multi-year cohorts toward direct IT career training for underserved youth and persons with disabilities. [Editable figure — must be independently confirmed by Foundation trustees and finance records before publication.]",
    category: "Funding & Donations",
    showOnHome: false,
    needsConfirmation: true,
    sortOrder: 8,
  },
  {
    slug: "membership-subscription-fee",
    question: "How much is the membership subscription fee?",
    answer:
      "Annual membership fees are configured in Foundation settings and displayed live on the Join Membership and Training Partner pages (local defaults: GHS 60.00/year for individual Bronze membership, GHS 500.00/year for approved Affiliate organisations, and GHS 60.00/person/year for Affiliate-enrolled Beneficiaries). Fees are subject to review and confirmation by the Foundation.",
    category: "Membership",
    showOnHome: false,
    needsConfirmation: false,
    sortOrder: 9,
  },
  {
    slug: "membership-begin-end",
    question: "When does membership begin and end?",
    answer:
      "Memberships run for one year under the Foundation’s active renewal policy configured in site settings (local default: calendar year from January 1 to December 31, or a rolling 12-month term if updated by administrators). Members receive renewal countdown notices inside their dashboard.",
    category: "Membership",
    showOnHome: false,
    needsConfirmation: false,
    sortOrder: 10,
  },
  {
    slug: "membership-plans-available",
    question: "What membership plans are available?",
    answer:
      "There are three distinct participation paths: Bronze Membership (for individuals managing their own annual account), Affiliate Membership (for eligible NGOs and registered community-based organisations, subject to review), and Beneficiary Membership (for eligible learners enrolled by an approved, active Affiliate — learners do not self-register for Beneficiary membership).",
    category: "Membership",
    showOnHome: false,
    needsConfirmation: false,
    sortOrder: 11,
  },
  {
    slug: "how-to-subscribe-bronze",
    question: "How do I subscribe to Bronze membership?",
    answer:
      "Visit the Bronze Membership page, create your secure account with your email and password, and complete the annual fee through Paystack checkout in GHS. Once payment is verified server-side, your Member-Dashboard becomes active and you can request learning-platform access where eligible.",
    category: "Membership",
    showOnHome: false,
    needsConfirmation: false,
    sortOrder: 12,
  },
  {
    slug: "how-to-register-affiliate",
    question: "How do I register for Affiliate membership?",
    answer:
      "Eligible Ghanaian NGOs, international NGOs registered in Ghana, and district-registered community-based organisations can submit the Affiliate Registration form with registration details and an optional logo. The Foundation reviews every application; after approval and active Affiliate membership payment, your organisation can enrol eligible beneficiaries.",
    category: "Membership",
    showOnHome: false,
    needsConfirmation: false,
    sortOrder: 13,
  },
  {
    slug: "can-i-cancel-membership",
    question: "Can I cancel my membership?",
    answer:
      "Yes. You may contact the Foundation team through your Member-Dashboard inbox or the Contact Us page to request cancellation of your membership at any time during the year. Please note that cancellation terms and any refund policies should be confirmed with the Foundation.",
    category: "Membership",
    showOnHome: false,
    needsConfirmation: true,
    sortOrder: 14,
  },
  {
    slug: "how-to-apply-scholarship",
    question: "How do I apply for a scholarship or training place?",
    answer:
      "Submit the online Application form with your contact details, preferred course categories, institutional status, and acknowledgement of Foundation rules. Applications are reviewed separately from membership. Submitting an application does not collect payment and does not guarantee a scholarship or training place.",
    category: "Applications",
    showOnHome: false,
    needsConfirmation: false,
    sortOrder: 15,
  },
  {
    slug: "still-have-questions",
    question: "Still have questions?",
    answer:
      "Please visit our Contact Us page, email foundation@wattprostudies.com, call 024 323 9497, or use the WhatsApp contact button. Signed-in members can also message the Foundation administration team directly from their Member-Dashboard inbox.",
    category: "Support",
    showOnHome: false,
    needsConfirmation: false,
    sortOrder: 16,
  },
];

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runIdempotentSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runIdempotentSeed(): Promise<void> {
  // 1. Ensure default site_settings exist (never overwrite admin-edited settings!)
  for (const [key, value] of Object.entries(DEFAULT_SITE_SETTINGS)) {
    await db
      .insert(siteSettings)
      .values({
        key,
        value: value as unknown as Record<string, unknown>,
        description: `Configurable setting: ${key}`,
      })
      .onConflictDoNothing({ target: siteSettings.key });
  }

  // 2. Ensure default FAQ items exist (never overwrite admin-edited FAQs!)
  for (const item of INITIAL_FAQS) {
    await db
      .insert(faqItems)
      .values(item)
      .onConflictDoNothing({ target: faqItems.slug });
  }

  // 3. Seed starter accounts & sample records ONLY if users table is completely empty
  const [{ totalUsers }] = await db.select({ totalUsers: count() }).from(users);
  if (Number(totalUsers) > 0) {
    return;
  }

  const now = new Date();
  const yearStart = new Date(Date.UTC(now.getFullYear(), 0, 1));
  const yearEnd = new Date(Date.UTC(now.getFullYear(), 11, 31, 23, 59, 59));
  const expiringSoonDate = new Date(now.getTime() + 18 * 24 * 60 * 60 * 1000);

  const [adminUser] = await db
    .insert(users)
    .values({
      username: "foundation.admin",
      email: "admin@foundation.wattprostudies.com",
      fullName: "Foundation Administrator",
      phone: "024 323 9497",
      passwordHash: await hashPassword("Admin@NanaBene2026!"),
      role: "admin",
      smsConsent: false,
      mustSetPassword: false,
    })
    .returning();

  const [bronzeMember] = await db
    .insert(users)
    .values({
      username: "ama.mensah",
      email: "ama.mensah@example.com",
      fullName: "Ama Mensah",
      phone: "0244123456",
      passwordHash: await hashPassword("Member@2026!"),
      role: "member",
      smsConsent: true,
      smsConsentUpdatedAt: now,
      mustSetPassword: false,
    })
    .returning();

  const [affiliateOwner] = await db
    .insert(users)
    .values({
      username: "accra.girls.tech",
      email: "director@accragirlstech.org",
      fullName: "Akosua Osei-Bonsu",
      phone: "0209876543",
      passwordHash: await hashPassword("Affiliate@2026!"),
      role: "affiliate",
      smsConsent: true,
      smsConsentUpdatedAt: now,
      mustSetPassword: false,
    })
    .returning();

  const [pendingAffOwner] = await db
    .insert(users)
    .values({
      username: "tamale.youth.cbo",
      email: "info@tamaleyouthcbo.org",
      fullName: "Ibrahim Fuseini",
      phone: "0248765432",
      passwordHash: await hashPassword("Pending@2026!"),
      role: "affiliate",
      smsConsent: false,
      mustSetPassword: false,
    })
    .returning();

  const [beneficiaryUser] = await db
    .insert(users)
    .values({
      username: "kwame.boateng",
      email: "kwame.boateng@example.com",
      fullName: "Kwame Boateng",
      phone: "0551239876",
      passwordHash: await hashPassword("Learner@2026!"),
      role: "member",
      smsConsent: false,
      mustSetPassword: false,
    })
    .returning();

  // Approved active affiliate
  const [approvedAffiliate] = await db
    .insert(affiliates)
    .values({
      userId: affiliateOwner.id,
      organisationName: "Accra Girls Digital Literacy Network (Demo)",
      organisationType: "ghanaian_ngo",
      registrationNumber: "CG-NGO-2024-0812",
      location: "Adenta, Greater Accra, Ghana",
      website: "https://foundation.wattprostudies.com/",
      organisationPhone: "0209876543",
      directoryConsent: true,
      approvalStatus: "approved",
      reviewNotes: "Sample approved organisation for demo verification.",
      reviewedBy: adminUser.id,
      reviewedAt: now,
    })
    .returning();

  // Pending affiliate
  await db.insert(affiliates).values({
    userId: pendingAffOwner.id,
    organisationName: "Northern Inclusive Youth Hub (Demo)",
    organisationType: "district_cbo",
    registrationNumber: "TMA-CBO-2025-114",
    location: "Tamale, Northern Region, Ghana",
    website: null,
    organisationPhone: "0248765432",
    directoryConsent: true,
    approvalStatus: "pending",
    reviewNotes: null,
  });

  // Active Bronze membership (expiring in 18 days to showcase renewal countdown reminder!)
  const [bronzeMem] = await db
    .insert(memberships)
    .values({
      userId: bronzeMember.id,
      category: "bronze",
      fundingType: "paid",
      status: "active",
      feeGhs: "60.00",
      startsAt: yearStart,
      expiresAt: expiringSoonDate,
    })
    .returning();

  // Active Affiliate membership
  const [affMem] = await db
    .insert(memberships)
    .values({
      userId: affiliateOwner.id,
      category: "affiliate",
      fundingType: "paid",
      status: "active",
      feeGhs: "500.00",
      startsAt: yearStart,
      expiresAt: yearEnd,
    })
    .returning();

  // Pending Affiliate's membership (pending payment & approval)
  await db.insert(memberships).values({
    userId: pendingAffOwner.id,
    category: "affiliate",
    fundingType: "paid",
    status: "pending_payment",
    feeGhs: "500.00",
  });

  // Beneficiary membership enrolled by Approved Affiliate
  const [benMem] = await db
    .insert(memberships)
    .values({
      userId: beneficiaryUser.id,
      category: "beneficiary",
      fundingType: "affiliate_funded",
      status: "active",
      enrolledByAffiliateId: approvedAffiliate.id,
      feeGhs: "60.00",
      startsAt: yearStart,
      expiresAt: yearEnd,
    })
    .returning();

  // Verified paid membership payments
  await db.insert(payments).values([
    {
      reference: "NBIF-MEM-DEMO-0001",
      userId: bronzeMember.id,
      membershipId: bronzeMem.id,
      purpose: "bronze_membership",
      amountGhs: "60.00",
      currency: "GHS",
      status: "verified",
      provider: "paystack",
      providerReference: "PS-DEMO-BRONZE-001",
      providerStatus: "success",
      verifiedVia: "verify_api",
      paidAt: yearStart,
    },
    {
      reference: "NBIF-MEM-DEMO-0002",
      userId: affiliateOwner.id,
      membershipId: affMem.id,
      affiliateId: approvedAffiliate.id,
      purpose: "affiliate_membership",
      amountGhs: "500.00",
      currency: "GHS",
      status: "verified",
      provider: "paystack",
      providerReference: "PS-DEMO-AFF-001",
      providerStatus: "success",
      verifiedVia: "verify_api",
      paidAt: yearStart,
    },
    {
      reference: "NBIF-BEN-DEMO-0003",
      userId: affiliateOwner.id,
      membershipId: benMem.id,
      affiliateId: approvedAffiliate.id,
      purpose: "beneficiary_enrolment",
      amountGhs: "60.00",
      currency: "GHS",
      status: "verified",
      provider: "paystack",
      providerReference: "PS-DEMO-BEN-001",
      providerStatus: "success",
      verifiedVia: "verify_api",
      paidAt: yearStart,
    },
  ]);

  // Separate donation record (NEVER counted in membership revenue)
  await db.insert(donations).values({
    reference: "NBIF-DON-DEMO-0001",
    donorName: "Kofi Asante (Demo Supporter)",
    donorEmail: "kofi.asante@example.com",
    amountGhs: "250.00",
    currency: "GHS",
    campaignSlug: "general",
    message: "Supporting inclusive IT education for learners in Ghana.",
    status: "verified",
    provider: "paystack",
    providerReference: "PS-DEMO-DON-001",
    providerStatus: "success",
    verifiedVia: "verify_api",
    paidAt: now,
  });

  // Unambiguous per-platform learning access records:
  // Ama has Bonjour CONFIRMED (ready to open Bonjour URL), while WATT E-School is still PENDING!
  await db.insert(learningPlatformAccess).values([
    {
      userId: bronzeMember.id,
      platformKey: "bonjour",
      status: "confirmed",
      selectedCourses: "Cybersecurity Fundamentals, Microsoft Excel Essentials, Web Design Basics",
      externalAccountEmail: bronzeMember.email,
      adminNotes: "Provider confirmed active Bonjour learner account.",
      approvedBy: adminUser.id,
      approvedAt: yearStart,
      providerConfirmedBy: adminUser.id,
      providerConfirmedAt: yearStart,
      studySessionCount: 4,
      lastStudiedAt: now,
    },
    {
      userId: bronzeMember.id,
      platformKey: "watt_eschool",
      status: "pending",
      selectedCourses: "Cybersecurity, Artificial Intelligence, Sign Language Basics",
      externalAccountEmail: bronzeMember.email,
      adminNotes: "Awaiting separate WATT E-School review and external provider confirmation.",
    },
    {
      userId: beneficiaryUser.id,
      platformKey: "watt_eschool",
      status: "confirmed",
      selectedCourses: "Software Development, Data Analytics",
      externalAccountEmail: beneficiaryUser.email,
      adminNotes: "WATT E-School access confirmed independently by provider.",
      approvedBy: adminUser.id,
      approvedAt: yearStart,
      providerConfirmedBy: adminUser.id,
      providerConfirmedAt: yearStart,
      studySessionCount: 2,
      lastStudiedAt: now,
    },
  ]);

  // Study goals to draw Ama back to study on her confirmed platform
  await db.insert(studyGoals).values([
    {
      userId: bronzeMember.id,
      platformKey: "bonjour",
      courseTitle: "Introduction to Cybersecurity & Safe Digital Practice",
      progressStatus: "in_progress",
      notes: "Completed Module 2; return this weekend for Module 3 lab.",
      lastStudiedAt: now,
    },
    {
      userId: bronzeMember.id,
      platformKey: "bonjour",
      courseTitle: "Practical Data Literacy with Spreadsheets",
      progressStatus: "planned",
      notes: "Next course after cybersecurity module.",
      lastStudiedAt: now,
    },
  ]);

  // Two-way messages in Member Inbox
  await db.insert(messages).values([
    {
      threadUserId: bronzeMember.id,
      senderId: adminUser.id,
      senderRole: "admin",
      subject: "Welcome to Nana Bene I Foundation — Bonjour Access Confirmed",
      body: "Hello Ama, welcome to your Member-Dashboard! Your Bonjour E-Learning provider account has been confirmed. You can launch Bonjour directly from your Learning Platforms Hub. Your WATT E-School request is tracked separately and is currently pending review.",
      isReadByMember: false,
      isReadByAdmin: true,
      smsRequested: false,
      smsStatus: "not_requested",
      emailStatus: "not_configured",
    },
    {
      threadUserId: bronzeMember.id,
      senderId: bronzeMember.id,
      senderRole: "member",
      subject: "Question about WATT E-School timeline",
      body: "Thank you for confirming my Bonjour account! I started my first course today. Could you let me know when my separate WATT E-School request will be reviewed?",
      isReadByMember: true,
      isReadByAdmin: false,
      smsRequested: false,
      smsStatus: "not_requested",
      emailStatus: "not_requested",
    },
  ]);

  // Sample Scholarship Application (separate from membership)
  await db.insert(scholarshipApplications).values({
    reference: "NBIF-APP-DEMO-0001",
    userId: bronzeMember.id,
    fullName: "Abena Serwaa (Demo Applicant)",
    phone: "0241122334",
    email: "abena.serwaa@example.com",
    courseCategories: ["Cybersecurity", "Data and Data Analytics"],
    courseNames: "Cybersecurity Operations & Applied Data Analytics",
    institution: "Accra Technical University",
    applicantStatus: "student",
    staffTitle: null,
    subscriptionOption: "GHS 300.00 — 5 courses + free certificates",
    rulesAcknowledged: true,
    reviewStatus: "pending",
    adminNotes: null,
  });

  await db.insert(auditLogs).values({
    actorId: adminUser.id,
    actorEmail: adminUser.email,
    action: "seed_initialized",
    entityType: "system",
    entityId: "initial",
    details: { message: "Initial settings, editable FAQs, and starter demo records seeded safely." },
  });
}
