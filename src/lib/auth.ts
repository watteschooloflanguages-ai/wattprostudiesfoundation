import { cookies } from "next/headers";
import { db } from "@/db";
import { sessions, users, affiliates } from "@/db/schema";
import { and, eq, gt } from "drizzle-orm";
import { constantTimeEqual, generateSecureToken, sha256, verifyRequestOrigin } from "./security";

export const SESSION_COOKIE_NAME = "nbif_session";
export const CSRF_COOKIE_NAME = "nbif_csrf";

export type UserRole = "member" | "affiliate" | "admin";

export interface AuthenticatedUser {
  id: number;
  username: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  smsConsent: boolean;
  mustSetPassword: boolean;
  isActive: boolean;
  hasAffiliateProfile: boolean;
}

export interface ActiveSession {
  sessionId: number;
  csrfToken: string;
  expiresAt: Date;
  user: AuthenticatedUser;
}

export async function createSession(params: {
  userId: number;
  rememberMe?: boolean;
  ipAddress?: string;
  userAgent?: string;
}): Promise<{ rawToken: string; csrfToken: string; expiresAt: Date }> {
  const rawToken = generateSecureToken(32);
  const tokenHash = sha256(rawToken);
  const csrfToken = generateSecureToken(24);
  const ttlMs = params.rememberMe
    ? 30 * 24 * 60 * 60 * 1000 // 30 days
    : 24 * 60 * 60 * 1000; // 24 hours
  const expiresAt = new Date(Date.now() + ttlMs);

  await db.insert(sessions).values({
    tokenHash,
    userId: params.userId,
    csrfToken,
    rememberMe: Boolean(params.rememberMe),
    ipAddress: params.ipAddress?.slice(0, 64) ?? null,
    userAgent: params.userAgent?.slice(0, 500) ?? null,
    expiresAt,
  });

  const cookieStore = await cookies();
  const isProdHttps =
    process.env.NODE_ENV === "production" &&
    (process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ?? false);

  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProdHttps,
    path: "/",
    expires: expiresAt,
  });

  cookieStore.set(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    sameSite: "lax",
    secure: isProdHttps,
    path: "/",
    expires: expiresAt,
  });

  return { rawToken, csrfToken, expiresAt };
}

export async function getCurrentSession(): Promise<ActiveSession | null> {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken) return null;

    const tokenHash = sha256(rawToken);
    const now = new Date();

    const rows = await db
      .select({
        sessionId: sessions.id,
        csrfToken: sessions.csrfToken,
        expiresAt: sessions.expiresAt,
        userId: users.id,
        username: users.username,
        email: users.email,
        fullName: users.fullName,
        phone: users.phone,
        role: users.role,
        smsConsent: users.smsConsent,
        mustSetPassword: users.mustSetPassword,
        isActive: users.isActive,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
      .limit(1);

    const row = rows[0];
    if (!row || !row.isActive) return null;

    const [aff] = await db
      .select({ id: affiliates.id })
      .from(affiliates)
      .where(eq(affiliates.userId, row.userId))
      .limit(1);

    return {
      sessionId: row.sessionId,
      csrfToken: row.csrfToken,
      expiresAt: row.expiresAt,
      user: {
        id: row.userId,
        username: row.username,
        email: row.email,
        fullName: row.fullName,
        phone: row.phone,
        role: row.role as UserRole,
        smsConsent: row.smsConsent,
        mustSetPassword: row.mustSetPassword,
        isActive: row.isActive,
        hasAffiliateProfile: Boolean(aff),
      },
    };
  } catch {
    return null;
  }
}

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = sha256(rawToken);
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(CSRF_COOKIE_NAME);
}

export function verifyCsrfForSession(req: Request, session: ActiveSession): boolean {
  if (!verifyRequestOrigin(req)) return false;
  const headerToken = req.headers.get("x-csrf-token");
  if (!headerToken) return false;
  return constantTimeEqual(headerToken, session.csrfToken);
}

export function getDashboardLinksForUser(user: AuthenticatedUser | null): Array<{
  label: string;
  href: string;
}> {
  if (!user) return [];
  const links: Array<{ label: string; href: string }> = [
    { label: "Member-Dashboard", href: "/dashboard/member" },
  ];
  if (user.role === "affiliate" || user.hasAffiliateProfile) {
    links.push({ label: "Affiliate-Dashboard", href: "/dashboard/affiliate" });
  }
  if (user.role === "admin") {
    links.push({ label: "Admin-Dashboard", href: "/dashboard/admin" });
  }
  return links;
}

export function getDefaultDashboardForUser(user: AuthenticatedUser): string {
  if (user.role === "admin") return "/dashboard/admin";
  if (user.role === "affiliate" || user.hasAffiliateProfile) return "/dashboard/affiliate";
  return "/dashboard/member";
}
