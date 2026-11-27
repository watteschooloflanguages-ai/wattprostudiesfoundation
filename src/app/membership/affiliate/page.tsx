import Link from "next/link";
import { CheckCircle2, Info } from "lucide-react";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";
import { AffiliateRegistrationForm } from "@/components/AffiliateRegistrationForm";
import { getSiteSettings } from "@/lib/settings";
import { getCurrentSession } from "@/lib/auth";
import { formatGhs } from "@/lib/domain";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Affiliate Membership",
  description:
    "Apply for Affiliate Membership for eligible NGOs and registered community-based organisations in Ghana.",
};

export default async function AffiliateMembershipPage() {
  const [settings, session] = await Promise.all([
    getSiteSettings(),
    getCurrentSession(),
  ]);

  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Partner Organisations"
        title="Affiliate Membership"
        subtitle="For eligible NGOs and district-registered community organisations supporting learners in Ghana."
        breadcrumbLabel="Affiliate Membership"
      />

      <section className="py-14 sm:py-16 bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Advantages & Rules */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-3xl bg-white border border-neutral-200 p-7 shadow-xs space-y-5">
              <div className="flex items-center gap-4">
                <img
                  src="/assets/images/affiliate-membership.png"
                  alt="Affiliate Membership handshake graphic"
                  className="w-24 h-24 object-contain rounded-xl shrink-0"
                />
                <div>
                  <span className="inline-block rounded-full bg-plum/12 text-plum px-3 py-1 text-xs font-bold uppercase">
                    Subject to Review
                  </span>
                  <p className="mt-1 font-heading text-2xl font-bold text-charcoal">
                    {formatGhs(settings.affiliateFeeGhs)}
                    <span className="text-xs font-normal text-neutral-500"> / year</span>
                  </p>
                  <p className="text-xs text-neutral-600">
                    Beneficiaries: {formatGhs(settings.beneficiaryFeeGhs)} / person / year
                  </p>
                </div>
              </div>

              <p className="text-sm text-neutral-700 leading-relaxed">
                Eligible organisations submit an application for Foundation review. After
                administrative approval and activation of an annual Affiliate membership,
                your organisation can enrol and manage eligible beneficiaries from your
                Affiliate-Dashboard.
              </p>

              <div className="space-y-2">
                <h2 className="font-heading text-lg font-bold text-charcoal">
                  Eligible Organisation Types
                </h2>
                <ul className="space-y-2 text-sm text-neutral-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-plum shrink-0 mt-0.5" />
                    <span>Ghanaian NGOs.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-plum shrink-0 mt-0.5" />
                    <span>International NGOs registered in Ghana.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-plum shrink-0 mt-0.5" />
                    <span>
                      Community-based organisations registered with the relevant district
                      authorities.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-xl bg-plum/8 border border-plum/20 p-4 text-xs sm:text-sm text-charcoal flex items-start gap-2.5">
                <Info className="w-4 h-4 text-plum shrink-0 mt-0.5" />
                <span>
                  Pending, rejected, inactive, or expired affiliates cannot enrol
                  beneficiaries. Public directory listing appears only when an
                  organisation opts in, is approved, and maintains active membership.
                </span>
              </div>

              <Link
                href="/affiliate-directory"
                className="inline-block text-sm font-bold text-plum hover:text-coral transition-colors"
              >
                Browse approved organisations in the Affiliate Directory →
              </Link>
            </div>
          </div>

          {/* Application Form */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-white border border-neutral-200 p-7 sm:p-9 shadow-sm space-y-6">
              <div>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
                  Affiliate Registration Application
                </h2>
                <p className="mt-1.5 text-sm text-neutral-600">
                  Submit your organisation’s registration details for administrative
                  review. Payment is completed after your application is approved.
                </p>
              </div>
              <AffiliateRegistrationForm
                isSignedIn={Boolean(session)}
                existingUserEmail={session?.user.email ?? null}
                csrfToken={session?.csrfToken ?? null}
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
