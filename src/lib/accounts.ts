import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword } from "./password";
import { audit, type Result } from "./services";

export const EXISTING_EMAIL_MESSAGE = "An account already uses this email address. Please sign in, or reset your password if you have forgotten it. A second account has not been created.";

export const str = (fd: FormData, key: string): string => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

/** Creates an account, refusing duplicates. Existing email addresses are pointed at sign-in / password reset instead. */
export async function registerUser(input: { name: string; email: string; phone: string; username?: string; password: string; smsConsent: boolean }): Promise<Result<{ userId: number }> & { field?: string }> {
  const email = input.email.trim().toLowerCase();
  const username = input.username?.trim().toLowerCase() || null;
  const [byEmail] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (byEmail) return { ok: false, error: EXISTING_EMAIL_MESSAGE, field: "email" };
  if (username) {
    const [byName] = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
    if (byName) return { ok: false, error: "That username is already taken. Please choose another.", field: "username" };
  }
  try {
    const [user] = await db
      .insert(users)
      .values({ name: input.name.trim(), email, username, phone: input.phone.trim(), passwordHash: await hashPassword(input.password), smsConsent: input.smsConsent, smsConsentAt: input.smsConsent ? new Date() : null })
      .returning({ id: users.id });
    await audit(user.id, "account.created", "user", user.id);
    return { ok: true, userId: user.id };
  } catch {
    return { ok: false, error: EXISTING_EMAIL_MESSAGE, field: "email" };
  }
}
