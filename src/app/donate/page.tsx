import Link from "next/link";
import { CheckCircle2, Heart, ShieldCheck } from "lucide-react";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";
import { DonateForm } from "@/components/DonateForm";
import { getSiteSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Donate",
  description:
    "Support digital learning, practical IT training, and inclusive opportunity for underserved Ghanaian learners.",
};

export default async function DonatePage() {
  const settings = await getSiteSettings();

  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Support Inclusive Education"
        title="Help widen access to digital learning, practical training and opportunity for Ghanaian learners."
        breadcrumbLabel="Donate"
      />

      <section className="py-14 sm:py-16 bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Donation Form Card */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-white border border-neutral-200 p-7 sm:p-10 shadow-sm space-y-6">
              <div>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
                  Make a Voluntary Donation (GHS)
                </h2>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  Donations support technology learning, practical training, and digital
                  inclusion resources for underserved learners in Ghana.
                </p>
              </div>
              <DonateForm
                minGhs={settings.donationMinGhs}
                maxGhs={settings.donationMaxGhs}
                buttonText={settings.donationButtonText}
              />
            </div>
          </div>

          {/* Transparency & Accounting Card */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-3xl bg-white border border-neutral-200 p-7 shadow-xs space-y-4">
              <div className="w-11 h-11 rounded-xl bg-coral/10 text-coral flex items-center justify-center">
                <Heart className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-heading text-xl font-bold text-charcoal">
                How Donations Are Recorded
              </h3>
              <ul className="space-y-3 text-sm text-neutral-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                  <span>
                    <strong>Separate from Membership Fees:</strong> Donations are tracked
                    in a dedicated donations ledger, never mixed with Bronze, Affiliate,
                    or Beneficiary membership revenue.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                  <span>
                    <strong>Verified Payment States:</strong> Every donation shows clear
                    pending, verified, or failed confirmation after server-side Paystack
                    verification.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                  <span>
                    <strong>Respectful Purpose:</strong> Contributions help widen access
                    to IT education and learning resources for girls, young people, and
                    persons with disabilities in Ghana.
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl bg-charcoal text-white p-6 space-y-3">
              <div className="flex items-center gap-2 text-gold text-xs font-bold uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                <span>Looking for Membership?</span>
              </div>
              <p className="text-sm text-neutral-200 leading-relaxed">
                Donations do not activate a membership account. If you want an individual
                or organisational membership account, register through Join Membership.
              </p>
              <Link
                href="/join-membership"
                className="inline-block text-sm font-bold text-gold hover:underline"
              >
                Go to Join Membership →
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
