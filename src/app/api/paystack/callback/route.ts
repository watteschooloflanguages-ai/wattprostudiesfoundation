import { refreshByReference } from "@/lib/services";

export const dynamic = "force-dynamic";

/**
 * Where Paystack returns the visitor's browser. The query string is NOT trusted: we only
 * take the reference from it, ask Paystack server-to-server what really happened, and
 * then show the status page.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const reference = url.searchParams.get("reference") ?? url.searchParams.get("trxref") ?? "";
  if (!/^(MEM|DON)-[A-Z0-9-]{10,60}$/.test(reference)) return new Response(null, { status: 303, headers: { Location: "/" } });
  await refreshByReference(reference).catch((e) => console.error("[paystack] verify failed", e));
  return new Response(null, { status: 303, headers: { Location: `/payment/${reference}` } });
}
