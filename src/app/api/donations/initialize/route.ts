import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { donations } from "@/db/schema";
import { getSiteSettings } from "@/lib/settings";
import {
  generatePaymentReference,
  initializePaystackTransaction,
} from "@/lib/paystack";
import { checkRateLimit, getClientIp, verifyRequestOrigin } from "@/lib/security";
import { writeAuditLog } from "@/lib/audit";
import { ensureDatabaseSeeded } from "@/db/seed";
import { formatGhs } from "@/lib/domain";

const donationSchema = z.object({
  donorName: z.string().trim().max(160).optional().default(""),
  donorEmail: z.string().trim().email("Please enter a valid email address.").max(255),
  amountGhs: z.number().finite().positive("Please enter a valid donation amount in GHS."),
  campaignSlug: z.string().trim().max(80).optional().default("general"),
  message: z.string().trim().max(500).optional().default(""),
});

export async function POST(req: Request) {
  await ensureDatabaseSeeded();
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(`donate:${ip}`, 15, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many donation requests. Please wait ${limit.retryAfterSec} seconds.` },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = donationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid donation details." },
      { status: 400 }
    );
  }

  const settings = await getSiteSettings();
  const minGhs = Number(settings.donationMinGhs);
  const maxGhs = Number(settings.donationMaxGhs);

  if (parsed.data.amountGhs < minGhs || parsed.data.amountGhs > maxGhs) {
    return NextResponse.json(
      {
        error: `Donation amount must be between ${formatGhs(minGhs)} and ${formatGhs(maxGhs)}.`,
      },
      { status: 400 }
    );
  }

  const reference = generatePaymentReference("DON");
  const amountRounded = Number(parsed.data.amountGhs.toFixed(2));

  await db.insert(donations).values({
    reference,
    donorName: parsed.data.donorName || null,
    donorEmail: parsed.data.donorEmail.toLowerCase(),
    amountGhs: amountRounded.toFixed(2),
    currency: "GHS",
    campaignSlug: parsed.data.campaignSlug || "general",
    message: parsed.data.message || null,
    status: "pending",
    provider: "paystack",
  });

  const appOrigin =
    req.headers.get("origin") ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://foundation.wattprostudies.com";
  const callbackUrl = `${appOrigin.replace(/\/$/, "")}/checkout/verify?reference=${encodeURIComponent(
    reference
  )}`;

  const initRes = await initializePaystackTransaction({
    email: parsed.data.donorEmail.toLowerCase(),
    amountGhs: amountRounded,
    reference,
    callbackUrl,
    metadata: {
      purpose: "donation",
      campaignSlug: parsed.data.campaignSlug,
      donorName: parsed.data.donorName || "Anonymous Supporter",
    },
  });

  await writeAuditLog({
    actorEmail: parsed.data.donorEmail.toLowerCase(),
    action: "donation_initialized",
    entityType: "donation",
    entityId: reference,
    details: { amountGhs: amountRounded, mode: initRes.mode },
    ipAddress: ip,
  });

  return NextResponse.json({
    ok: true,
    reference,
    amountGhs: amountRounded,
    mode: initRes.mode,
    authorizationUrl: initRes.authorizationUrl,
  });
}
