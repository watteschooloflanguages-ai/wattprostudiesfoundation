import { NextResponse } from "next/server";
import { db } from "@/db";
import { donations, payments } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const reference = searchParams.get("reference")?.trim();
  if (!reference) {
    return NextResponse.json({ error: "Reference is required." }, { status: 400 });
  }

  const [pay] = await db
    .select({
      reference: payments.reference,
      amountGhs: payments.amountGhs,
      currency: payments.currency,
      status: payments.status,
      purpose: payments.purpose,
      paidAt: payments.paidAt,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .where(eq(payments.reference, reference))
    .limit(1);

  if (pay) {
    return NextResponse.json({
      found: true,
      kind: "membership_payment",
      ...pay,
    });
  }

  const [don] = await db
    .select({
      reference: donations.reference,
      amountGhs: donations.amountGhs,
      currency: donations.currency,
      status: donations.status,
      donorName: donations.donorName,
      paidAt: donations.paidAt,
      createdAt: donations.createdAt,
    })
    .from(donations)
    .where(eq(donations.reference, reference))
    .limit(1);

  if (don) {
    return NextResponse.json({
      found: true,
      kind: "donation",
      purpose: "donation",
      ...don,
    });
  }

  return NextResponse.json({ found: false }, { status: 404 });
}
