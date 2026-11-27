import Link from "next/link";
import { db } from "@/db";
import { affiliates, memberships } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { Building2, ExternalLink, MapPin, Phone } from "lucide-react";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";
import {
  isAffiliateVisibleInDirectory,
  ORGANISATION_TYPE_LABELS,
} from "@/lib/domain";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Affiliate Directory",
  description:
    "Public directory of approved, active Affiliate organisations that have opted in to be listed by Nana Bene I Foundation.",
};

export default async function AffiliateDirectoryPage() {
  const candidates = await db
    .select()
    .from(affiliates)
    .where(and(eq(affiliates.approvalStatus, "approved"), eq(affiliates.directoryConsent, true)))
    .orderBy(desc(affiliates.createdAt));

  const visibleAffiliates = [];
  for (const aff of candidates) {
    const [mem] = await db
      .select({ status: memberships.status, expiresAt: memberships.expiresAt })
      .from(memberships)
      .where(and(eq(memberships.userId, aff.userId), eq(memberships.category, "affiliate")))
      .orderBy(desc(memberships.createdAt))
      .limit(1);

    if (isAffiliateVisibleInDirectory(aff, mem)) {
      visibleAffiliates.push(aff);
    }
  }

  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Approved Partner Organisations"
        title="Affiliate Directory"
        subtitle="Organisations listed here have been reviewed and approved by Nana Bene I Foundation, hold an active Affiliate membership, and consented to public directory visibility."
        breadcrumbLabel="Affiliate Directory"
      />

      <section className="py-14 sm:py-16 bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="rounded-2xl bg-white border border-neutral-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-neutral-700 max-w-2xl">
              Are you a learner hoping to be enrolled as a Beneficiary? Reach out to an
              approved Affiliate organisation in your community below, or ask your school
              or NGO to apply.
            </p>
            <Link
              href="/membership/affiliate"
              className="px-5 py-2.5 rounded-xl bg-plum hover:bg-charcoal text-white text-sm font-bold shrink-0 transition-colors"
            >
              Register Your Organisation
            </Link>
          </div>

          {visibleAffiliates.length === 0 ? (
            <div className="rounded-3xl bg-white border border-neutral-200 p-12 text-center space-y-3">
              <Building2 className="w-10 h-10 text-neutral-400 mx-auto" />
              <h2 className="font-heading text-xl font-bold text-charcoal">
                No Public Affiliate Listings Yet
              </h2>
              <p className="text-sm text-neutral-600 max-w-md mx-auto">
                Approved and active organisations that opt into public listing will appear
                here automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleAffiliates.map((org) => (
                <article
                  key={org.id}
                  className="rounded-2xl bg-white border border-neutral-200 p-6 shadow-xs flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-12 h-12 rounded-xl bg-plum/10 text-plum flex items-center justify-center shrink-0 overflow-hidden">
                        {org.logoPath ? (
                          <img
                            src={org.logoPath}
                            alt={`${org.organisationName} logo`}
                            className="w-full h-full object-contain p-1"
                          />
                        ) : (
                          <Building2 className="w-6 h-6" />
                        )}
                      </div>
                      <span className="rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold">
                        Approved & Active
                      </span>
                    </div>

                    <div>
                      <h2 className="font-heading text-xl font-bold text-charcoal">
                        {org.organisationName}
                      </h2>
                      <p className="text-xs font-semibold text-plum mt-1">
                        {ORGANISATION_TYPE_LABELS[org.organisationType] ||
                          org.organisationType}
                      </p>
                    </div>

                    <ul className="space-y-1.5 text-sm text-neutral-600">
                      <li className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                        <span>{org.location}</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Phone className="w-4 h-4 text-coral shrink-0" />
                        <span>{org.organisationPhone}</span>
                      </li>
                    </ul>
                  </div>

                  {org.website && (
                    <a
                      href={org.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-plum hover:text-coral transition-colors pt-2 border-t border-neutral-100"
                    >
                      <span>Visit organisation website</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
