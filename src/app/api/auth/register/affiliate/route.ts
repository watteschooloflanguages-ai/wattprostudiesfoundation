import { NextResponse } from "next/server";
import { z } from "zod";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { db } from "@/db";
import { affiliates, memberships, messages, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  checkRateLimit,
  detectImageTypeFromBuffer,
  getClientIp,
  hashPassword,
  MAX_LOGO_SIZE_BYTES,
  sanitizeUsernameBase,
  verifyRequestOrigin,
} from "@/lib/security";
import { createSession, getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import { sendEmailNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";
import { ensureDatabaseSeeded } from "@/db/seed";

const affiliateFormSchema = z.object({
  organisationName: z.string().trim().min(2, "Organisation name is required.").max(200),
  organisationType: z.enum(["ghanaian_ngo", "international_ngo_ghana", "district_cbo"]),
  registrationNumber: z.string().trim().min(2, "Registration number is required.").max(120),
  location: z.string().trim().min(2, "Organisation location is required.").max(200),
  website: z
    .string()
    .trim()
    .max(255)
    .optional()
    .transform((v) => v || "")
    .refine(
      (v) => v === "" || /^https?:\/\/.+/i.test(v),
      "Website must start with http:// or https://"
    ),
  organisationPhone: z.string().trim().min(7, "Organisation phone is required.").max(40),
  directoryConsent: z.boolean().default(false),
  accountFullName: z.string().trim().optional(),
  accountEmail: z.string().trim().optional(),
  accountPhone: z.string().trim().optional(),
  accountPassword: z.string().optional(),
});

async function generateUniqueUsername(baseInput: string): Promise<string> {
  const base = sanitizeUsernameBase(baseInput);
  for (let i = 0; i < 10; i++) {
    const candidate = i === 0 ? base : `${base}${Math.floor(100 + Math.random() * 900)}`;
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, candidate))
      .limit(1);
    if (!existing) return candidate;
  }
  return `${base}_${Date.now().toString(36)}`;
}

export async function POST(req: Request) {
  await ensureDatabaseSeeded();
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(`reg-affiliate:${ip}`, 8, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Please wait ${limit.retryAfterSec} seconds.` },
      { status: 429 }
    );
  }

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid form submission." }, { status: 400 });
  }

  const rawFields = {
    organisationName: String(formData.get("organisationName") || ""),
    organisationType: String(formData.get("organisationType") || ""),
    registrationNumber: String(formData.get("registrationNumber") || ""),
    location: String(formData.get("location") || ""),
    website: String(formData.get("website") || ""),
    organisationPhone: String(formData.get("organisationPhone") || ""),
    directoryConsent: formData.get("directoryConsent") === "true",
    accountFullName: String(formData.get("accountFullName") || ""),
    accountEmail: String(formData.get("accountEmail") || ""),
    accountPhone: String(formData.get("accountPhone") || ""),
    accountPassword: String(formData.get("accountPassword") || ""),
  };

  const parsed = affiliateFormSchema.safeParse(rawFields);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please complete all required fields." },
      { status: 400 }
    );
  }

  // Handle optional logo upload (PNG/JPG/WebP, max 2 MB)
  let logoPath: string | null = null;
  const logoFile = formData.get("logo");
  if (logoFile instanceof File && logoFile.size > 0) {
    if (logoFile.size > MAX_LOGO_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Organisation logo must be 2 MB or smaller." },
        { status: 400 }
      );
    }
    const arrayBuffer = await logoFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const detected = detectImageTypeFromBuffer(buffer);
    if (!detected) {
      return NextResponse.json(
        { error: "Logo must be a valid PNG, JPG, or WebP image file." },
        { status: 400 }
      );
    }

    const uploadsDir = path.join(process.cwd(), "uploads", "logos");
    await fs.mkdir(uploadsDir, { recursive: true });
    const fileName = `aff-${crypto.randomUUID()}.${detected}`;
    await fs.writeFile(path.join(uploadsDir, fileName), buffer);
    logoPath = `/api/uploads/logos/${fileName}`;
  }

  const currentSession = await getCurrentSession();
  let userId: number;
  let userEmail: string;
  let userFullName: string;

  if (currentSession) {
    if (!verifyCsrfForSession(req, currentSession)) {
      return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
    }
    // Attach affiliate application to signed-in account if not already an affiliate
    const [existingAff] = await db
      .select({ id: affiliates.id })
      .from(affiliates)
      .where(eq(affiliates.userId, currentSession.user.id))
      .limit(1);

    if (existingAff) {
      return NextResponse.json(
        { error: "Your signed-in account already has an Affiliate organisation profile." },
        { status: 409 }
      );
    }
    userId = currentSession.user.id;
    userEmail = currentSession.user.email;
    userFullName = currentSession.user.fullName;

    if (currentSession.user.role === "member") {
      await db
        .update(users)
        .set({ role: "affiliate", updatedAt: new Date() })
        .where(eq(users.id, userId));
    }
  } else {
    // Validate new account fields
    if (!parsed.data.accountFullName || parsed.data.accountFullName.length < 2) {
      return NextResponse.json({ error: "Account contact full name is required." }, { status: 400 });
    }
    const emailCheck = z.string().email().safeParse(parsed.data.accountEmail);
    if (!emailCheck.success) {
      return NextResponse.json({ error: "A valid account email address is required." }, { status: 400 });
    }
    if (!parsed.data.accountPhone || parsed.data.accountPhone.length < 7) {
      return NextResponse.json({ error: "Account contact phone number is required." }, { status: 400 });
    }
    if (!parsed.data.accountPassword || parsed.data.accountPassword.length < 8) {
      return NextResponse.json(
        { error: "Account password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const email = emailCheck.data.toLowerCase();
    const [existingUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existingUser) {
      return NextResponse.json(
        {
          code: "EMAIL_EXISTS",
          error:
            "An account with this email address already exists. Please sign in first or reset your password instead of creating a duplicate account.",
        },
        { status: 409 }
      );
    }

    const username = await generateUniqueUsername(email);
    const passwordHash = await hashPassword(parsed.data.accountPassword);

    const [created] = await db
      .insert(users)
      .values({
        username,
        email,
        fullName: parsed.data.accountFullName,
        phone: parsed.data.accountPhone,
        passwordHash,
        role: "affiliate",
        smsConsent: false,
        mustSetPassword: false,
      })
      .returning();

    userId = created.id;
    userEmail = created.email;
    userFullName = created.fullName;

    await createSession({
      userId: created.id,
      rememberMe: false,
      ipAddress: ip,
      userAgent: req.headers.get("user-agent") || undefined,
    });
  }

  const settings = await getSiteSettings();
  const affiliateFee = Number(settings.affiliateFeeGhs);

  const [createdAffiliate] = await db
    .insert(affiliates)
    .values({
      userId,
      organisationName: parsed.data.organisationName,
      organisationType: parsed.data.organisationType,
      registrationNumber: parsed.data.registrationNumber,
      location: parsed.data.location,
      website: parsed.data.website || null,
      logoPath,
      organisationPhone: parsed.data.organisationPhone,
      directoryConsent: parsed.data.directoryConsent,
      approvalStatus: "pending",
    })
    .returning();

  await db.insert(memberships).values({
    userId,
    category: "affiliate",
    fundingType: "paid",
    status: "pending_payment",
    feeGhs: affiliateFee.toFixed(2),
  });

  const emailRes = await sendEmailNotification({
    userId,
    to: userEmail,
    subject: `Affiliate Application Received — ${parsed.data.organisationName}`,
    text: `Hello ${userFullName},\n\nWe have received the Affiliate Membership application for ${parsed.data.organisationName} (Registration No: ${parsed.data.registrationNumber}).\n\nOur team will review your organisation details. Beneficiary enrolment becomes available only after administrative approval and active annual Affiliate membership.\n\nLearning today. Building tomorrow.\nNana Bene I Foundation`,
    eventType: "affiliate_application_submitted",
  });

  await db.insert(messages).values({
    threadUserId: userId,
    senderId: null,
    senderRole: "admin",
    subject: "Affiliate Application Received — Pending Administrative Review",
    body: `Thank you, ${userFullName}. Your Affiliate Membership application for ${parsed.data.organisationName} has been recorded for administrative review. Once approved by the Foundation and your annual Affiliate membership is active, your organisation will be able to enrol eligible beneficiaries from your Affiliate-Dashboard.`,
    isReadByMember: false,
    isReadByAdmin: true,
    smsRequested: false,
    smsStatus: "not_requested",
    emailStatus: emailRes.status,
  });

  await writeAuditLog({
    actorId: userId,
    actorEmail: userEmail,
    action: "affiliate_application_submitted",
    entityType: "affiliate",
    entityId: createdAffiliate.id,
    details: {
      organisationName: createdAffiliate.organisationName,
      organisationType: createdAffiliate.organisationType,
      directoryConsent: createdAffiliate.directoryConsent,
    },
    ipAddress: ip,
  });

  return NextResponse.json({
    ok: true,
    affiliateId: createdAffiliate.id,
    redirectTo: "/dashboard/affiliate",
  });
}
