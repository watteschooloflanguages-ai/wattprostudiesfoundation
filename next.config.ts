import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Set DENY_FRAMING=true in production so the site cannot be embedded in another site (clickjacking).
  ...(process.env.DENY_FRAMING === "true"
    ? [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
      ]
    : []),
];

/**
 * Addresses used by the previous (WordPress) website, and the page that replaces each one.
 * The new site takes over the same domain, so bookmarks, search results and links in old emails
 * must keep working. Kept in step with OLD_ADDRESSES in scripts/check-links.py.
 */
const OLD_PAGES: Record<string, string> = {
  "about-us": "/about",
  "training-partner": "/training-partner",
  application: "/application",
  "contact-us": "/contact",
  "sponsorship-memberships": "/membership",
  "bronze-advantages-benefits": "/membership/bronze",
  "affiliate-advantages-benefits": "/membership/affiliate",
  // The old site also had Silver, Gold and Platinum pages. Those tiers are not offered now.
  "silver-advantages-benefits": "/membership",
  "gold-advantages-benefits": "/membership",
  "platinum-advantages-benefits": "/membership",
  "our-faqs": "/faqs",
  "our-volunteers": "/volunteer",
  "privacy-policy-2": "/privacy",
  "terms-conditions": "/terms",
  "donation/:path*": "/donate",
  "donations/:path*": "/donate",
  "2026/01/24/registration": "/membership",
};

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Affiliate logo uploads are limited to 2 MB by validation; the transport limit sits just above that.
  experimental: {
    agentUpgrade: "security",
    serverActions: { bodySizeLimit: "3mb" },
  },
  async redirects() {
    const matching = Object.entries(OLD_PAGES).flatMap(([oldPath, destination]) => {
      const withPrefix = { source: `/index.php/${oldPath}`, destination, permanent: true };
      // WordPress also answered without "index.php". Skip names that are real pages on this site.
      return `/${oldPath}` === destination ? [withPrefix] : [withPrefix, { source: `/${oldPath}`, destination, permanent: true }];
    });
    return [
      ...matching,
      // Anything else from the old site (theme demo pages, old posts) goes to the homepage, not an error.
      // Temporary, so it can be pointed somewhere better later without browsers remembering it.
      { source: "/index.php", destination: "/", permanent: false },
      { source: "/index.php/:path*", destination: "/", permanent: false },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
