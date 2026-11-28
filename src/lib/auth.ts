import { and, eq, gt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { affiliates, sessions, users, type Role } from "@/db/schema";
import { ensureBootstrapped } from "./bootstrap";
import { newToken, rateLimit, sha256 } from "./services";
import { embeddedPreview, isDemoMode, loadSettings } from "./settings";

const COOKIE = "nbf_session";
const SHORT_SESSION_HOURS = 12;
const REMEMBER_DAYS = 30;

export type SessionUser = { id: number; name: string; email: string; phone: string | null; role: Role; smsConsent: boolean; affiliateId: number | null };

/** Settings are read once per request and shared by every component that needs them. */
export const getSettings = cache(async () => {
  await ensureBootstrapped();
  return loadSettings();
});

async function isHttps(): Promise<boolean> {
  const h = await headers();
  return (h.get("x-forwarded-proto") ?? "").split(",")[0].trim() === "https";
}

/**
 * HttpOnly session cookie. SameSite=Lax by default. SameSite=None is used only for a demo
 * preview embedded in another site's frame, and still requires HTTPS.
 */
/**
 * Whether a visitor can stay signed in when the site is shown inside ANOTHER website's page (a frame).
 * Normally they cannot: browsers do not accept the session cookie there, which also protects
 * signed-in people from being tricked into clicking inside a disguised frame. The only exception is
 * a demo preview served over HTTPS.
 */
export async function signInWorksInFrames(): Promise<boolean> {
  return embeddedPreview() && (await isHttps());
}

async function cookieOptions() {
  const https = await isHttps();
  const none = https && embeddedPreview();
  return { httpOnly: true, secure: https || process.env.COOKIE_SECURE === "true", sameSite: none ? ("none" as const) : ("lax" as const), path: "/" };
}

export async function createSession(userId: number, remember: boolean) {
  const token = newToken();
  const ttlMs = remember ? REMEMBER_DAYS * 86400_000 : SHORT_SESSION_HOURS * 3600_000;
  await db.insert(sessions).values({ userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttlMs) });
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, userId));
  const jar = await cookies();
  // Without "Remember me" the cookie lasts for the browser session only (and 12 hours at most on the server).
  jar.set(COOKIE, token, { ...(await cookieOptions()), ...(remember ? { maxAge: Math.floor(ttlMs / 1000) } : {}) });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  jar.set(COOKIE, "", { ...(await cookieOptions()), maxAge: 0 });
}

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  await ensureBootstrapped();
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({ id: users.id, name: users.name, email: users.email, phone: users.phone, role: users.role, smsConsent: users.smsConsent })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  if (!row) return null;
  const [aff] = await db.select({ id: affiliates.id }).from(affiliates).where(eq(affiliates.ownerUserId, row.id)).limit(1);
  return { ...row, affiliateId: aff?.id ?? null };
});

/** Server-side gate for signed-in pages and actions. Sends visitors to login and back again. */
export async function requireUser(returnTo: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return user;
}

/** Server-side gate for every admin page and admin action. The UI hiding a link is never the only check. */
export async function requireAdmin(returnTo = "/admin"): Promise<SessionUser> {
  const user = await requireUser(returnTo);
  if (user.role !== "admin") redirect("/dashboard?notice=forbidden");
  return user;
}

/** Members' own pages. Administrators are sent to the Admin-Dashboard instead. */
export async function requireMember(returnTo: string): Promise<SessionUser> {
  const user = await requireUser(returnTo);
  if (user.role === "admin") redirect("/admin");
  return user;
}

export async function getBaseUrl(): Promise<string> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const proto = (h.get("x-forwarded-proto") ?? "http").split(",")[0].trim();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${proto}://${host}`;
}

/**
 * Base address for links sent by EMAIL (password reset, invitations). In production these are never
 * built from the request's Host header, which a caller can forge to point a victim's reset link at
 * another site. Returns null when APP_URL is missing, and the caller must then refuse to send.
 */
export async function getLinkBaseUrl(): Promise<string | null> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.NODE_ENV !== "production" || isDemoMode()) return getBaseUrl();
  console.error("[config] APP_URL is not set. Password-reset and invitation emails are disabled until it is set to the site's public address.");
  return null;
}

/**
 * The visitor's address as seen by OUR reverse proxy. X-Forwarded-For is a list that each proxy
 * appends to, and anything before our own proxy's entry can be typed in by the visitor, so we count
 * back from the end by the number of proxies we run (TRUSTED_PROXY_HOPS, default 1).
 */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS) || 1);
  const chain = (h.get("x-forwarded-for") ?? "").split(",").map((part) => part.trim()).filter(Boolean);
  if (chain.length) return chain[Math.max(0, chain.length - hops)];
  return h.get("x-real-ip")?.trim() || null;
}

/**
 * Limit per network address. Limits are sized for shared connections (a school computer lab, an
 * NGO office, or a mobile network where many people appear as one address). When the address is
 * unknown, everyone would share one counter, so only a much higher site-wide cap applies.
 */
export async function limitByNetwork(bucket: string, limit: number, windowSeconds: number): Promise<boolean> {
  const ip = await clientIp();
  return ip ? rateLimit(`${bucket}:${ip}`, limit, windowSeconds) : rateLimit(`${bucket}:unknown`, limit * 25, windowSeconds);
}
