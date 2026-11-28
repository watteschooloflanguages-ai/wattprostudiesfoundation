import fs from "node:fs";
import path from "node:path";
import { db } from "@/db";
import { settings as settingsTable } from "@/db/schema";
import { describePolicy, formatGhs, toPesewas, type RenewalPolicy } from "./rules";

/** Local defaults. Administrators change these in Admin-Dashboard → Settings; nothing in the UI hardcodes them. */
export const SETTING_DEFAULTS = {
  bronze_fee: "60.00",
  affiliate_fee: "500.00",
  beneficiary_fee: "60.00",
  renewal_policy: "calendar_year",
  commencement_date: "01-01",
  reminder_days: "30",
  whatsapp_number: "233201255448",
  bonjour_url: "https://bonjourgh.com/",
  watt_eschool_url: "https://www.watteschool.com/",
  watt_url: "https://wattprostudies.com/",
  donate_button_text: "Donate Now",
  donation_min: "1.00",
  donation_max: "1000000.00",
  paystack_channels: "card,mobile_money",
  paystack_public_key: "",
  sms_enabled: "false",
  sms_sender_id: "",
  volunteer_open: "true",
  volunteer_min_age: "18",
  volunteer_require_checks: "true",
} as const;

/** Settings stored as "true" / "false" and shown as tick boxes. */
export const BOOLEAN_SETTINGS: readonly string[] = ["sms_enabled", "volunteer_open", "volunteer_require_checks"];

export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type Settings = Record<SettingKey, string>;

export async function loadSettings(): Promise<Settings> {
  const rows = await db.select().from(settingsTable);
  const merged: Record<string, string> = { ...SETTING_DEFAULTS };
  for (const row of rows) if (row.key in SETTING_DEFAULTS) merged[row.key] = row.value;
  return merged as Settings;
}

export function feesFrom(s: Settings) {
  const fee = (key: SettingKey) => toPesewas(s[key]) ?? toPesewas(SETTING_DEFAULTS[key]) ?? 0;
  return { bronze: fee("bronze_fee"), affiliate: fee("affiliate_fee"), beneficiary: fee("beneficiary_fee") };
}

export function feeLabels(s: Settings) {
  const f = feesFrom(s);
  return { bronze: formatGhs(f.bronze), affiliate: formatGhs(f.affiliate), beneficiary: formatGhs(f.beneficiary) };
}

export function policyText(s: Settings): string {
  return describePolicy(s.renewal_policy as RenewalPolicy, s.commencement_date);
}

export function whatsappLink(s: Settings): string {
  return `https://wa.me/${s.whatsapp_number.replace(/[^\d]/g, "")}`;
}

/**
 * Demo mode (demo accounts with a shared password, payment simulation, one-time links shown on screen).
 * It is refused outright when a LIVE Paystack key is configured, whatever SEED_DEMO says.
 */
type DemoFile = { enabled?: boolean; password?: string; embeddedPreview?: boolean };
let demoFile: DemoFile | null | undefined;

/** demo.config.json in the project root. Used for previews, where environment files are not kept. */
function readDemoFile(): DemoFile | null {
  if (demoFile === undefined) {
    try {
      demoFile = JSON.parse(fs.readFileSync(path.join(process.cwd(), "demo.config.json"), "utf8")) as DemoFile;
    } catch {
      demoFile = null;
    }
  }
  return demoFile;
}

/**
 * The whole decision, as a pure function so that every combination can be tested.
 * 1. Never alongside a live payment key.
 * 2. An explicit SEED_DEMO in the environment always wins, either way.
 * 3. Otherwise demo.config.json decides, but only on a site that has not been given its public
 *    address. Every real deployment sets APP_URL, which switches file-based demo mode off.
 */
export function demoModeFor(env: Record<string, string | undefined>, file: { enabled?: boolean } | null): boolean {
  if ((env.PAYSTACK_SECRET_KEY ?? "").startsWith("sk_live_")) return false;
  if (env.SEED_DEMO !== undefined) return env.SEED_DEMO === "true";
  return !env.APP_URL && file?.enabled === true;
}

export function isDemoMode(): boolean {
  return demoModeFor(process.env, readDemoFile());
}

export const demoPassword = (): string | null => process.env.DEMO_PASSWORD || readDemoFile()?.password || null;

/** The preview is shown inside another site's frame, so the session cookie must be allowed there. Demo mode only. */
export const embeddedPreview = (): boolean => process.env.SESSION_SAMESITE === "none" || (isDemoMode() && readDemoFile()?.embeddedPreview === true);
export const paystackConfigured = () => !!process.env.PAYSTACK_SECRET_KEY;
export const emailConfigured = () => !!process.env.SMTP_HOST;
export const smsKeyConfigured = () => !!process.env.SMS_API_KEY;
