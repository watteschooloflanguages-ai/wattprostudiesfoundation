"use server";

import { eq, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";
import { EXISTING_EMAIL_MESSAGE, registerUser, str } from "../accounts";
import { clientIp, createSession, destroySession, getBaseUrl, getLinkBaseUrl, limitByNetwork } from "../auth";
import { sendEmail } from "../notify";
import { hashPassword, verifyPassword } from "../password";
import { safeNextPath } from "../rules";
import { audit, createUserToken, ensureMembership, rateLimit, setPasswordWithToken, sha256, startMembershipCheckout } from "../services";
import { emailConfigured, isDemoMode } from "../settings";
import { accountSchema, fieldErrors, invalid, passwordPairSchema, type FormState } from "../validation";

let dummyHash: Promise<string> | null = null;

export async function loginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const identifier = str(fd, "identifier").trim().toLowerCase();
  const password = str(fd, "password");
  if (!identifier || !password) return { ok: false, message: "Enter your email or username and your password." };
  // Counters are keyed on a hash, so whatever was typed into the box is never stored.
  const who = sha256(identifier).slice(0, 24);
  const ip = (await clientIp()) ?? "unknown";
  // 8 tries per account from one network; 40 per account overall, so one person cannot easily lock another out.
  const allowed = (await limitByNetwork("login-ip", 100, 900)) && (await rateLimit(`login-id-ip:${who}:${ip}`, 8, 900)) && (await rateLimit(`login-id:${who}`, 40, 900));
  if (!allowed) return { ok: false, message: "Too many sign-in attempts. Please wait 15 minutes and try again, or reset your password.", link: { href: "/forgot-password", label: "Reset your password" } };

  const [user] = await db.select().from(users).where(or(eq(users.email, identifier), eq(users.username, identifier))).limit(1);
  // Always run a hash comparison so response time does not reveal whether the account exists.
  dummyHash ??= hashPassword("not-a-real-password");
  const valid = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !user.passwordHash || !valid) {
    await audit(null, "login.failed", "user", user?.id ?? null);
    return { ok: false, message: "The email/username or password is incorrect. If you were enrolled by an organisation and have not set a password yet, use “Forgot your password”.", link: { href: "/forgot-password", label: "Forgot your password?" } };
  }
  await createSession(user.id, fd.get("remember") === "on");
  await audit(user.id, "login.success", "user", user.id);
  const next = safeNextPath(str(fd, "next"));
  if (user.role === "admin") redirect(next?.startsWith("/admin") ? next : "/admin");
  redirect(next && !next.startsWith("/admin") ? next : "/dashboard");
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

/** Bronze registration: creates the account, signs the member in, then goes straight to checkout. */
export async function registerBronzeAction(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await limitByNetwork("register", 40, 3600))) return { ok: false, message: "Too many registrations from this network in the last hour. Please try again a little later." };
  const parsed = accountSchema.safeParse({ name: str(fd, "name"), email: str(fd, "email"), phone: str(fd, "phone"), username: str(fd, "username"), password: str(fd, "password"), confirmPassword: str(fd, "confirmPassword") });
  const errors = parsed.success ? {} : fieldErrors(parsed.error);
  if (fd.get("acknowledge") !== "on") errors.acknowledge = "Please confirm that you understand membership does not guarantee a scholarship or training place.";
  if (!parsed.success || Object.keys(errors).length) return invalid(errors);

  const created = await registerUser({ ...parsed.data, username: parsed.data.username || undefined, smsConsent: fd.get("smsConsent") === "on" });
  if (!created.ok) {
    return created.error === EXISTING_EMAIL_MESSAGE
      ? { ok: false, message: created.error, errors: { email: "This email already has an account." }, link: { href: "/login", label: "Go to Member Login" } }
      : { ok: false, message: created.error, errors: { [created.field ?? "form"]: created.error } };
  }
  await createSession(created.userId, false);
  const membership = await ensureMembership(created.userId, "bronze");
  await sendEmail(parsed.data.email, "Your Nana Bene I Foundation account", `Hello ${parsed.data.name},\n\nYour account has been created. Your Bronze membership becomes active once your annual fee payment has been verified. You can pay or renew at any time from your Member-Dashboard.\n\nMembership does not guarantee a scholarship or training place.`);
  const checkout = await startMembershipCheckout({ payerUserId: created.userId, payerEmail: parsed.data.email, membershipId: membership.id, baseUrl: await getBaseUrl() });
  redirect(checkout.ok ? checkout.url : "/dashboard");
}

export async function forgotPasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const identifier = str(fd, "identifier").trim().toLowerCase();
  if (!identifier) return { ok: false, message: "Enter your email address or username.", errors: { identifier: "Enter your email address or username." } };
  const allowed = (await limitByNetwork("forgot-ip", 30, 3600)) && (await rateLimit(`forgot-id:${sha256(identifier).slice(0, 24)}`, 3, 3600));
  if (!allowed) return { ok: false, message: "Too many reset requests. Please wait an hour before trying again." };
  // Checked before looking anyone up, so this answer is the same whether or not the account exists.
  const base = await getLinkBaseUrl();
  if (!base) return { ok: false, message: "Password reset is temporarily unavailable on this site. Please contact the Foundation for help." };

  const state: FormState = { ok: true, message: "If an account matches those details, we have sent a link to choose a new password. The link works once and expires in 2 hours. Check your spam folder if it does not arrive." };
  const [user] = await db.select().from(users).where(or(eq(users.email, identifier), eq(users.username, identifier))).limit(1);
  if (!user) return state;
  const token = await createUserToken(user.id, "reset", 2);
  const url = `${base}/reset-password/${token}`;
  await sendEmail(user.email, "Choose a new password", `Hello ${user.name},\n\nUse this one-time link to choose a new password (valid for 2 hours):\n${url}\n\nIf you did not ask for this, you can ignore this email; your password has not changed.`, { sensitive: true });
  await audit(user.id, "account.reset_requested", "user", user.id);
  if (isDemoMode() && !emailConfigured()) state.secret = { label: "Demo mode only: email is not configured, so the one-time link is shown here instead of being emailed.", value: url };
  return state;
}

export async function resetPasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await limitByNetwork("reset", 40, 3600))) return { ok: false, message: "Too many attempts. Please try again later." };
  const parsed = passwordPairSchema.safeParse({ password: str(fd, "password"), confirmPassword: str(fd, "confirmPassword") });
  if (!parsed.success) return invalid(fieldErrors(parsed.error));
  const done = await setPasswordWithToken(str(fd, "token"), parsed.data.password);
  if (!done) return { ok: false, message: "This link has expired or has already been used. Please request a new one.", link: { href: "/forgot-password", label: "Request a new link" } };
  redirect("/login?notice=password-set");
}
