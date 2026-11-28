import type { MetadataRoute } from "next";
import { getBaseUrl } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Every public page. Add a line here when a public page is added (scripts/check-links.py checks this list is complete). */
const PUBLIC_PAGES = ["/", "/about", "/training-partner", "/application", "/partnership", "/membership", "/membership/bronze", "/membership/affiliate", "/membership/beneficiary", "/volunteer", "/donate", "/contact", "/faqs", "/affiliates", "/terms", "/privacy"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await getBaseUrl();
  return PUBLIC_PAGES.map((page) => ({ url: `${base}${page}`, changeFrequency: page === "/" || page === "/faqs" || page === "/affiliates" ? "weekly" : "monthly", priority: page === "/" ? 1 : 0.7 }));
}
