import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { contactInquiries } from "@/db/schema";
import { checkRateLimit, getClientIp, verifyRequestOrigin } from "@/lib/security";
import { sendEmailNotification } from "@/lib/notifications";
import { getSiteSettings } from "@/lib/settings";

const contactSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your name.").max(160),
  email: z.string().trim().email("Please enter a valid email address.").max(255),
  phone: z.string().trim().max(40).optional().default(""),
  topic: z.string().trim().min(2, "Please choose a topic.").max(100),
  message: z.string().trim().min(10, "Please enter a message of at least 10 characters.").max(3000),
});

export async function POST(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(`contact:${ip}`, 8, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many messages sent. Please wait ${limit.retryAfterSec} seconds.` },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please check the form fields." },
      { status: 400 }
    );
  }

  const [created] = await db
    .insert(contactInquiries)
    .values({
      fullName: parsed.data.fullName,
      email: parsed.data.email.toLowerCase(),
      phone: parsed.data.phone || null,
      topic: parsed.data.topic,
      message: parsed.data.message,
    })
    .returning();

  const settings = await getSiteSettings();
  await sendEmailNotification({
    to: settings.contactEmail,
    subject: `[Contact Inquiry] ${parsed.data.topic} — ${parsed.data.fullName}`,
    text: `From: ${parsed.data.fullName} <${parsed.data.email}>\nPhone: ${
      parsed.data.phone || "Not provided"
    }\nTopic: ${parsed.data.topic}\n\n${parsed.data.message}`,
    eventType: "contact_inquiry",
  });

  return NextResponse.json({
    ok: true,
    id: created.id,
    message: "Thank you for contacting Nana Bene I Foundation. Our team will respond as soon as possible.",
  });
}
