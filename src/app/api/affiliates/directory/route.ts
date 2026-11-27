import { NextResponse } from "next/server";
import { db } from "@/db";
import { affiliates, memberships } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { isAffiliateVisibleInDirectory } from "@/lib/domain";
import { ensureDatabaseSeeded } from "@/db/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDatabaseSeeded();
  const rows = await db
    .select({
      id: affiliates.id,
      userId: affiliates.userId,
      organisationName: affiliates.organisationName,
      organisationType: affiliates.organisationType,
      location: affiliates.location,
      website: affiliates.website,
      logoPath: affiliates.logoPath,
      organisationPhone: affiliates.organisationPhone,
      directoryConsent: affiliates.directoryConsent,
      approvalStatus: affiliates.approvalStatus,
    })
    .from(affiliates)
    .where(and(eq(affiliates.approvalStatus, "approved"), eq(affiliates.directoryConsent, true)))
    .orderBy(desc(affiliates.createdAt));

  const visible = [];
  for (const aff of rows) {
    const [latestMem] = await db
      .select({ status: memberships.status, expiresAt: memberships.expiresAt })
      .from(memberships)
      .where(and(eq(memberships.userId, aff.userId), eq(memberships.category, "affiliate")))
      .orderBy(desc(memberships.createdAt))
      .limit(1);

    if (isAffiliateVisibleInDirectory(aff, latestMem)) {
      visible.push({
        id: aff.id,
        organisationName: aff.organisationName,
        organisationType: aff.organisationType,
        location: aff.location,
        website: aff.website,
        logoPath: aff.logoPath,
        organisationPhone: aff.organisationPhone,
      });
    }
  }

  return NextResponse.json({ affiliates: visible });
}
