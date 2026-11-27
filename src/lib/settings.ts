import { db } from "@/db";
import { siteSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { RenewalPolicy } from "./domain";

export interface SubscriptionOptionConfig {
  id: string;
  label: string;
  feeNote: string;
  needsConfirmation: boolean;
}

export interface SiteSettingsMap {
  bronzeFeeGhs: number;
  affiliateFeeGhs: number;
  beneficiaryFeeGhs: number;
  donationMinGhs: number;
  donationMaxGhs: number;
  donationButtonText: string;
  renewalPolicy: RenewalPolicy;
  commencementDate: string;
  renewalReminderDays: number;
  whatsappNumber: string;
  contactEmail: string;
  contactPhone: string;
  headerAddress: string;
  contactAddress: string;
  wattProStudiesUrl: string;
  bonjourUrl: string;
  wattEschoolUrl: string;
  paystackMode: "test" | "live";
  paystackPublicKey: string;
  smsEnabled: boolean;
  smsSenderId: string;
  smsProviderLabel: string;
  applicationSubscriptionOptions: SubscriptionOptionConfig[];
}

export const DEFAULT_SITE_SETTINGS: SiteSettingsMap = {
  bronzeFeeGhs: 60,
  affiliateFeeGhs: 500,
  beneficiaryFeeGhs: 60,
  donationMinGhs: 1,
  donationMaxGhs: 1000000,
  donationButtonText: "Continue to secure payment",
  renewalPolicy: "calendar_year",
  commencementDate: "2026-01-01",
  renewalReminderDays: 30,
  whatsappNumber: "233201255448",
  contactEmail: "foundation@wattprostudies.com",
  contactPhone: "024 323 9497",
  headerAddress: "29 Ayabeng Avenue, Adenta Housing Down, Aviation Road",
  contactAddress:
    "29 Ayabeng Avenue, Adenta Housing Down, Aviation Road Opposite H & M Supermarket, Ghana.",
  wattProStudiesUrl: "https://wattprostudies.com/",
  bonjourUrl: "https://bonjourgh.com/",
  wattEschoolUrl: "https://www.watteschool.com/",
  paystackMode: "test",
  paystackPublicKey: process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || "",
  smsEnabled: false,
  smsSenderId: process.env.SMS_SENDER_ID || "NanaBeneIT",
  smsProviderLabel: "Optional HTTP SMS Gateway",
  applicationSubscriptionOptions: [
    {
      id: "staff_free",
      label: "Staff personnel — free",
      feeNote: "Eligibility and institutional staff status subject to Foundation confirmation.",
      needsConfirmation: true,
    },
    {
      id: "ghs_300_5_courses",
      label: "GHS 300.00 — 5 courses + free certificates",
      feeNote: "Fee, course list, and certificate terms subject to Foundation and provider confirmation before launch.",
      needsConfirmation: true,
    },
    {
      id: "ghs_500_7_courses",
      label: "GHS 500.00 — 7 courses + free certificates",
      feeNote: "Fee, course list, and certificate terms subject to Foundation and provider confirmation before launch.",
      needsConfirmation: true,
    },
    {
      id: "ghs_800_16_courses",
      label: "GHS 800.00 — 16 courses + free certificates",
      feeNote: "Fee, course list, and certificate terms subject to Foundation and provider confirmation before launch.",
      needsConfirmation: true,
    },
    {
      id: "ghs_300_stu_6m",
      label: "GHS 300.00 — 6 months of STU training courses",
      feeNote: "Fee, schedule, and eligibility subject to Foundation confirmation before launch.",
      needsConfirmation: true,
    },
  ],
};

export async function getSiteSettings(): Promise<SiteSettingsMap> {
  try {
    const rows = await db.select().from(siteSettings);
    const merged: SiteSettingsMap = { ...DEFAULT_SITE_SETTINGS };
    for (const row of rows) {
      if (!(row.key in merged) || row.value === undefined || row.value === null) {
        continue;
      }
      const defaultVal = (DEFAULT_SITE_SETTINGS as unknown as Record<string, unknown>)[row.key];
      const target = merged as unknown as Record<string, unknown>;
      if (typeof defaultVal === "string") {
        target[row.key] = String(row.value);
      } else if (typeof defaultVal === "number") {
        const parsed = Number(row.value);
        target[row.key] = Number.isFinite(parsed) ? parsed : defaultVal;
      } else if (typeof defaultVal === "boolean") {
        target[row.key] = Boolean(row.value);
      } else {
        target[row.key] = row.value;
      }
    }
    return merged;
  } catch {
    return { ...DEFAULT_SITE_SETTINGS };
  }
}

export async function updateSiteSettings(
  updates: Partial<SiteSettingsMap>,
  adminUserId?: number
): Promise<SiteSettingsMap> {
  const entries = Object.entries(updates).filter(
    ([key, val]) => key in DEFAULT_SITE_SETTINGS && val !== undefined
  );

  for (const [key, value] of entries) {
    await db
      .insert(siteSettings)
      .values({
        key,
        value: value as unknown as Record<string, unknown>,
        updatedBy: adminUserId ?? null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: {
          value: value as unknown as Record<string, unknown>,
          updatedBy: adminUserId ?? null,
          updatedAt: new Date(),
        },
      });
  }

  return getSiteSettings();
}

export async function getSettingValue<K extends keyof SiteSettingsMap>(
  key: K
): Promise<SiteSettingsMap[K]> {
  try {
    const [row] = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.key, key))
      .limit(1);
    if (row && row.value !== undefined && row.value !== null) {
      return row.value as SiteSettingsMap[K];
    }
  } catch {
    // Fallback to default
  }
  return DEFAULT_SITE_SETTINGS[key];
}
