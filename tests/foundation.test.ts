import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import {
  calculateMembershipPeriod,
  calculateRenewalCountdown,
  calculateRevenueMetrics,
  canAffiliateEnrolBeneficiary,
  getApprovedPlatformLaunchUrl,
  isAffiliateVisibleInDirectory,
} from "../src/lib/domain";
import {
  detectImageTypeFromBuffer,
  getSafeRedirectPath,
  hashPassword,
  redactSensitiveTokens,
  verifyPassword,
} from "../src/lib/security";
import {
  signLocalSandboxWebhook,
  verifyPaystackWebhookSignature,
} from "../src/lib/paystack";

describe("Affiliate Beneficiary Enrolment Eligibility (Section 7 & 15)", () => {
  const futureDate = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
  const pastDate = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);

  it("blocks pending affiliates even if they have a membership record", () => {
    const res = canAffiliateEnrolBeneficiary(
      { approvalStatus: "pending" },
      { status: "active", expiresAt: futureDate }
    );
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain("pending");
  });

  it("blocks rejected affiliates", () => {
    const res = canAffiliateEnrolBeneficiary(
      { approvalStatus: "rejected" },
      { status: "active", expiresAt: futureDate }
    );
    expect(res.allowed).toBe(false);
  });

  it("blocks approved affiliates with unpaid or expired membership", () => {
    expect(
      canAffiliateEnrolBeneficiary(
        { approvalStatus: "approved" },
        { status: "pending_payment", expiresAt: null }
      ).allowed
    ).toBe(false);

    expect(
      canAffiliateEnrolBeneficiary(
        { approvalStatus: "approved" },
        { status: "active", expiresAt: pastDate }
      ).allowed
    ).toBe(false);
  });

  it("allows beneficiary enrolment ONLY when approved AND active membership", () => {
    const res = canAffiliateEnrolBeneficiary(
      { approvalStatus: "approved" },
      { status: "active", expiresAt: futureDate }
    );
    expect(res.allowed).toBe(true);
  });

  it("controls public directory visibility strictly by consent + approved + active", () => {
    expect(
      isAffiliateVisibleInDirectory(
        { approvalStatus: "approved", directoryConsent: true },
        { status: "active", expiresAt: futureDate }
      )
    ).toBe(true);

    expect(
      isAffiliateVisibleInDirectory(
        { approvalStatus: "approved", directoryConsent: false },
        { status: "active", expiresAt: futureDate }
      )
    ).toBe(false);

    expect(
      isAffiliateVisibleInDirectory(
        { approvalStatus: "pending", directoryConsent: true },
        { status: "active", expiresAt: futureDate }
      )
    ).toBe(false);
  });
});

describe("Unambiguous Per-Platform Learning Access (Section 13 & 15)", () => {
  const urls = {
    bonjourUrl: "https://bonjourgh.com/",
    wattEschoolUrl: "https://www.watteschool.com/",
  };

  it("returns exact provider URL only when status is confirmed", () => {
    expect(
      getApprovedPlatformLaunchUrl({ platformKey: "bonjour", status: "confirmed" }, urls)
    ).toBe("https://bonjourgh.com/");

    expect(
      getApprovedPlatformLaunchUrl({ platformKey: "watt_eschool", status: "confirmed" }, urls)
    ).toBe("https://www.watteschool.com/");
  });

  it("never exposes launch URL when status is pending, approved, submitted, rejected, or suspended", () => {
    for (const st of ["pending", "approved", "submitted", "rejected", "suspended"]) {
      expect(
        getApprovedPlatformLaunchUrl({ platformKey: "bonjour", status: st }, urls)
      ).toBeNull();
      expect(
        getApprovedPlatformLaunchUrl({ platformKey: "watt_eschool", status: st }, urls)
      ).toBeNull();
    }
  });
});

describe("Revenue Separation & Complimentary Non-Revenue Accounting (Section 9, 12, 15)", () => {
  it("keeps paid membership revenue separate from donations and complimentary grants", () => {
    const metrics = calculateRevenueMetrics(
      [
        { amountGhs: "60.00", status: "verified" },
        { amountGhs: "500.00", status: "verified" },
        { amountGhs: "60.00", status: "pending" },
        { amountGhs: "60.00", status: "failed" },
      ],
      [
        { amountGhs: "250.00", status: "verified" },
        { amountGhs: "100.00", status: "pending" },
      ],
      3 // complimentary grants
    );

    expect(metrics.paidMembershipRevenueGhs).toBe(560);
    expect(metrics.verifiedDonationTotalGhs).toBe(250);
    expect(metrics.complimentaryGrantCount).toBe(3);
  });
});

describe("Renewal Policy & Countdown Reminders", () => {
  it("computes calendar year Jan 1 to Dec 31 cleanly", () => {
    const { startsAt, expiresAt } = calculateMembershipPeriod(
      "calendar_year",
      "2026-01-01",
      new Date("2026-06-15T10:00:00Z")
    );
    expect(startsAt.toISOString().slice(0, 10)).toBe("2026-01-01");
    expect(expiresAt.toISOString().slice(0, 10)).toBe("2026-12-31");
  });

  it("extends active calendar_year and rolling_year memberships cleanly on early renewal", () => {
    const calRenewed = calculateMembershipPeriod(
      "calendar_year",
      "2026-01-01",
      new Date("2026-12-10T10:00:00Z"),
      {
        status: "active",
        startsAt: "2026-01-01T00:00:00Z",
        expiresAt: "2026-12-31T23:59:59Z",
        isRenewal: true,
      }
    );
    expect(calRenewed.expiresAt.toISOString().slice(0, 10)).toBe("2027-12-31");

    const rollRenewed = calculateMembershipPeriod(
      "rolling_year",
      "2026-01-01",
      new Date("2026-12-10T10:00:00Z"),
      {
        status: "active",
        startsAt: "2025-12-28T00:00:00Z",
        expiresAt: "2026-12-28T00:00:00Z",
        isRenewal: true,
      }
    );
    expect(rollRenewed.expiresAt.toISOString().slice(0, 10)).toBe("2027-12-28");
  });

  it("flags expiring_soon within reminder window and expired after expiry", () => {
    const now = new Date("2026-12-15T00:00:00Z");
    const expiring = calculateRenewalCountdown(
      {
        status: "active",
        startsAt: "2026-01-01T00:00:00Z",
        expiresAt: "2026-12-31T23:59:59Z",
      },
      30,
      now
    );
    expect(expiring.state).toBe("expiring_soon");
    expect(expiring.daysRemaining).toBeGreaterThan(0);

    const expired = calculateRenewalCountdown(
      {
        status: "active",
        startsAt: "2025-01-01T00:00:00Z",
        expiresAt: "2025-12-31T23:59:59Z",
      },
      30,
      now
    );
    expect(expired.state).toBe("expired");
  });
});

describe("Security, Paystack Webhooks & Asset Compliance (Section 2 & 14)", () => {
  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("StrongPass@2026!");
    expect(hash).not.toContain("StrongPass@2026!");
    expect(await verifyPassword("StrongPass@2026!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("blocks open redirects in return path sanitizer", () => {
    expect(getSafeRedirectPath("/dashboard/member")).toBe("/dashboard/member");
    expect(getSafeRedirectPath("//evil.com/phish")).toBe("/dashboard/member");
    expect(getSafeRedirectPath("https://evil.com")).toBe("/dashboard/member");
    expect(getSafeRedirectPath("/api/auth/logout")).toBe("/dashboard/member");
  });

  it("verifies HMAC-SHA512 Paystack webhook signatures and rejects tampering", () => {
    const payload = JSON.stringify({
      event: "charge.success",
      data: { reference: "NBIF-MEM-TEST-1", amount: 6000, currency: "GHS" },
    });
    const sig = signLocalSandboxWebhook(payload);
    expect(verifyPaystackWebhookSignature(payload, sig)).toBe(true);
    expect(verifyPaystackWebhookSignature(`${payload} `, sig)).toBe(false);
    expect(verifyPaystackWebhookSignature(payload, "invalid-sig")).toBe(false);
  });

  it("validates PNG/JPEG/WebP magic bytes and rejects non-image uploads", () => {
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpgBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const svgBuf = Buffer.from("<svg><script>alert(1)</script></svg>");

    expect(detectImageTypeFromBuffer(pngBuf)).toBe("png");
    expect(detectImageTypeFromBuffer(jpgBuf)).toBe("jpg");
    expect(detectImageTypeFromBuffer(svgBuf)).toBeNull();
  });

  it("redacts sensitive one-time password tokens from notification log previews", () => {
    const raw =
      "Use this link: https://foundation.wattprostudies.com/reset-password?token=abcdef1234567890 within 1 hour.";
    const redacted = redactSensitiveTokens(raw);
    expect(redacted).not.toContain("abcdef1234567890");
    expect(redacted).toContain("?token=[REDACTED]");
  });

  it("ensures unrelated footer-logo.png is never referenced anywhere in src/", () => {
    const srcDir = path.resolve(__dirname, "../src");
    const stack = [srcDir];
    const violations: string[] = [];

    while (stack.length > 0) {
      const current = stack.pop()!;
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) {
          stack.push(full);
        } else if (/\.(ts|tsx|css)$/.test(entry.name)) {
          const text = fs.readFileSync(full, "utf8");
          if (text.includes("footer-logo.png")) {
            violations.push(full);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
