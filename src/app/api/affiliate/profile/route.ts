import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { affiliates } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentSession, verifyCsrfForSession } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/security";

const updateAffiliateSchema = z.object({
  directoryConsent: z.boolean().optional(),
  organisationPhone: z.string().trim().min(7).max(40).optional(),
  website: z
    .string()
    .trim()
    .max(255)
    .optional()
    .refine(
      (v) => v === undefined || v === "" || /^https?:\/\/.+/i.test(v),
      "Website must start with http:// or https://"
    ),
});

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const [affiliate] = await db
    .select()
    .from(affiliates)
    .where(eq(affiliates.userId, session.user.id))
    .limit(1);

  if (!affiliate) {
    return NextResponse.json({ error: "Affiliate profile not found." }, { status: 404 });
  }

  const parsed = updateAffiliateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update." },
      { status: 400 }
    );
  }

  const [updated] = await db
    .update(affiliates)
    .set({
      directoryConsent:
        parsed.data.directoryConsent !== undefined
          ? parsed.data.directoryConsent
          : affiliate.directoryConsent,
      organisationPhone: parsed.data.organisationPhone ?? affiliate.organisationPhone,
      website:
        parsed.data.website !== undefined ? parsed.data.website || null : affiliate.website,
      updatedAt: new Date(),
    })
    .where(eq(affiliates.id, affiliate.id))
    .returning();

  await writeAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "affiliate_profile_updated",
    entityType: "affiliate",
    entityId: affiliate.id,
    details: { directoryConsent: updated.directoryConsent },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, affiliate: updated });
}
