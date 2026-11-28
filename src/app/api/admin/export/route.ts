import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { platformAccess, users, type PlatformKey } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { PLATFORMS } from "@/lib/rules";
import { audit } from "@/lib/services";

export const dynamic = "force-dynamic";

/** Quotes every cell and neutralises values a spreadsheet would treat as a formula. */
const cell = (value: string | null) => {
  const v = value ?? "";
  return `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
};

/**
 * CSV of members APPROVED for one platform and not yet sent to that provider. Administrators only.
 * One platform per file, so a list for one provider never contains another provider's learners.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in required", { status: 401 });
  if (user.role !== "admin") return new Response("Forbidden", { status: 403 });
  const platform = PLATFORMS.find((p) => p.key === new URL(req.url).searchParams.get("platform"));
  if (!platform) return new Response("Unknown platform", { status: 400 });

  const rows = await db
    .select({ name: users.name, email: users.email, phone: users.phone, requestedAt: platformAccess.requestedAt })
    .from(platformAccess)
    .innerJoin(users, eq(users.id, platformAccess.userId))
    .where(and(eq(platformAccess.platform, platform.key as PlatformKey), eq(platformAccess.status, "approved")))
    .orderBy(asc(users.name));
  await audit(user.id, "access.exported", "platform_access", null, `${platform.name}: ${rows.length} approved record(s)`);

  const lines = [["Full name", "Email", "Phone", "Platform", "Access status", "Requested"].map(cell).join(",")];
  for (const r of rows) lines.push([r.name, r.email, r.phone, platform.name, "approved", r.requestedAt.toISOString().slice(0, 10)].map(cell).join(","));
  return new Response(`\uFEFF${lines.join("\r\n")}\r\n`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${platform.key}-approved-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" },
  });
}
