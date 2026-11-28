import type { MetadataRoute } from "next";
import { getBaseUrl } from "@/lib/auth";
import { isDemoMode } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Keeps account areas out of search engines. A demo preview is kept out of search engines entirely. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const privateAreas = ["/dashboard", "/admin", "/api/", "/payment/", "/reset-password/"];
  return {
    rules: [{ userAgent: "*", disallow: isDemoMode() ? [...privateAreas, "/"] : privateAreas }],
    sitemap: `${await getBaseUrl()}/sitemap.xml`,
  };
}
