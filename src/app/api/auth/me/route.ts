import { NextResponse } from "next/server";
import { getCurrentSession, getDashboardLinksForUser } from "@/lib/auth";
import { ensureDatabaseSeeded } from "@/db/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDatabaseSeeded();
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null, dashboardLinks: [] });
  }
  return NextResponse.json({
    authenticated: true,
    user: session.user,
    csrfToken: session.csrfToken,
    dashboardLinks: getDashboardLinksForUser(session.user),
  });
}
