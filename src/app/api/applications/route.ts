import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { db } from "@/db";
import { scholarshipApplications } from "@/db/schema";
import { getCurrentSession } from "@/lib/auth";
import { checkRateLimit, getClientIp, verifyRequestOrigin } from "@/lib/security";
import { sendEmailNotification } from "@/lib/notifications";
import { writeAuditLog } from "@/lib/audit";
import { ensureDatabaseSeeded } from "@/db/seed";

const applicationSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required.").max(160),
    phone: z.string().trim().min(7, "Phone number is required.").max(40),
    email: z.string().trim().email("Valid email address is required.").max(255),
    courseCategories: z
      .array(z.string().trim().min(2))
      .min(1, "Please select at least one course category."),
    courseNames: z.string().trim().min(2, "Please list your preferred course name(s).").max(2000),
    institution: z
      .string()
      .trim()
      .min(1, 'Please enter your institution or organisation, or "None".')
      .max(200),
    applicantStatus: z.enum(["student", "staff"]),
    staffTitle: z.string().trim().max(140).optional().default(""),
    subscriptionOption: z.string().trim().min(2, "Please select a subscription option.").max(220),
    rulesAcknowledged: z.boolean().refine((v) => v === true, {
      message:
        "You must acknowledge that you have read the rules and consent to the Foundation using this information to review your application.",
    }),
  })
  .superRefine((data, ctx) => {
    if (data.applicantStatus === "staff" && data.staffTitle.trim().length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["staffTitle"],
        message: "Staff title is required for staff applicants.",
      });
    }
  });

export async function POST(req: Request) {
  await ensureDatabaseSeeded();
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(`apply:${ip}`, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many applications submitted. Please wait ${limit.retryAfterSec} seconds.` },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = applicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please complete all required application fields." },
      { status: 400 }
    );
  }

  const session = await getCurrentSession();
  const reference = `NBIF-APP-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;

  const [created] = await db
    .insert(scholarshipApplications)
    .values({
      reference,
      userId: session?.user.id ?? null,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      email: parsed.data.email.toLowerCase(),
      courseCategories: parsed.data.courseCategories,
      courseNames: parsed.data.courseNames,
      institution: parsed.data.institution,
      applicantStatus: parsed.data.applicantStatus,
      staffTitle: parsed.data.applicantStatus === "staff" ? parsed.data.staffTitle : null,
      subscriptionOption: parsed.data.subscriptionOption,
      rulesAcknowledged: true,
      reviewStatus: "pending",
    })
    .returning();

  await sendEmailNotification({
    userId: session?.user.id ?? null,
    to: created.email,
    subject: `Application Received — Reference ${created.reference}`,
    text: `Hello ${created.fullName},\n\nYour scholarship and training application (Reference: ${created.reference}) has been recorded for Foundation review.\n\nSelected course categories: ${parsed.data.courseCategories.join(
      ", "
    )}\nOption indicated: ${created.subscriptionOption}\n\nPlease note: This form records your application for Foundation review. It does not collect payment or guarantee a scholarship or training place. The Foundation will contact you about next steps.\n\nLearning today. Building tomorrow.\nNana Bene I Foundation`,
    eventType: "scholarship_application_received",
  });

  await writeAuditLog({
    actorId: session?.user.id ?? null,
    actorEmail: created.email,
    action: "scholarship_application_submitted",
    entityType: "scholarship_application",
    entityId: created.reference,
    details: {
      applicantStatus: created.applicantStatus,
      categories: parsed.data.courseCategories,
      subscriptionOption: created.subscriptionOption,
    },
    ipAddress: ip,
  });

  return NextResponse.json({
    ok: true,
    reference: created.reference,
    message:
      "Your application has been recorded for Foundation review. No payment has been collected, and submitting an application does not guarantee a scholarship or training place.",
  });
}
