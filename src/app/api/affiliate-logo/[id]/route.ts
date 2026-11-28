import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { affiliates, memberships } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { directoryVisible } from "@/lib/rules";

export const dynamic = "force-dynamic";

/** A logo is public only while the organisation is publicly listed. Otherwise only its owner or an administrator may see it. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new Response("Not found", { status: 404 });
  const [row] = await db
    .select({ aff: { ownerUserId: affiliates.ownerUserId, status: affiliates.status, directoryConsent: affiliates.directoryConsent, logoMime: affiliates.logoMime, logoData: affiliates.logoData }, membership: memberships })
    .from(affiliates)
    .leftJoin(memberships, and(eq(memberships.userId, affiliates.ownerUserId), eq(memberships.category, "affiliate")))
    .where(eq(affiliates.id, id))
    .limit(1);
  if (!row?.aff.logoData || !row.aff.logoMime) return new Response("Not found", { status: 404 });
  const isPublic = directoryVisible(row.aff, row.membership);
  if (!isPublic) {
    const user = await getCurrentUser();
    if (!user || (user.role !== "admin" && user.id !== row.aff.ownerUserId)) return new Response("Not found", { status: 404 });
  }
  return new Response(Buffer.from(row.aff.logoData, "base64"), {
    headers: { "Content-Type": row.aff.logoMime, "Cache-Control": isPublic ? "public, max-age=300" : "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": "inline" },
  });
}
