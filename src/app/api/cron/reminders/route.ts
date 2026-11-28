import { timingSafeEqual } from "node:crypto";
import { ensureBootstrapped } from "@/lib/bootstrap";
import { runMaintenance, runReminders } from "@/lib/services";

export const dynamic = "force-dynamic";

/**
 * Daily renewal-reminder job. Call with:  Authorization: Bearer <CRON_SECRET>
 * Sends each reminder stage once per term and marks memberships past their expiry as expired.
 * Also re-checks pending payments with Paystack, closes abandoned checkouts and removes expired sessions.
 */
async function handle(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  const given = Buffer.from((req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""));
  const expected = Buffer.from(secret);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return Response.json({ error: "Unauthorised" }, { status: 401 });
  await ensureBootstrapped();
  return Response.json({ reminders: await runReminders(), housekeeping: await runMaintenance() });
}

export const GET = handle;
export const POST = handle;
