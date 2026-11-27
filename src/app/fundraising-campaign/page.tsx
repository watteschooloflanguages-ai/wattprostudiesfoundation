import { CheckCircle2, Heart } from "lucide-react";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";
import { DonateForm } from "@/components/DonateForm";
import { getSiteSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Fundraising Campaign",
  description:
    "Support Nana Bene I Foundation’s fundraising campaign widening IT education and inclusive digital training in Ghana.",
};

export default async function FundraisingCampaignPage() {
  const settings = await getSiteSettings();

  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Community Support"
        title="Fundraising Campaign"
        subtitle="Supporting inclusive digital learning, technology training, and accessible career pathways for underserved learners in Ghana."
        breadcrumbLabel="Fundraising Campaign"
      />

      <section className="py-14 sm:py-16 bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 space-y-6">
            <div className="rounded-3xl overflow-hidden border border-neutral-200 bg-white shadow-sm">
              <img
                src="/assets/images/learners.jpeg"
                alt="Young learner in a Foundation shirt practicing on a laptop in a classroom"
                className="w-full h-auto object-cover"
              />
            </div>

            <div className="rounded-3xl bg-white border border-neutral-200 p-7 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-coral">
                <Heart className="w-4 h-4" />
                <span>Why Your Support Matters</span>
              </div>
              <h2 className="font-heading text-2xl font-bold text-charcoal">
                Helping widen access to practical IT skills
              </h2>
              <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                Many motivated young people, girls, and persons with disabilities in Ghana
                face financial and infrastructure barriers to quality technology
                education. Voluntary campaign donations help the Foundation expand
                training sponsorships, community learning support, and inclusive IT
                resources.
              </p>
              <ul className="space-y-2.5 text-sm text-neutral-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                  <span>
                    Supports training access in cybersecurity, AI, software development,
                    data analytics, and cloud infrastructure.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                  <span>
                    Donations are accounted for strictly separately from membership fees.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                  <span>
                    Processed securely in GHS through Paystack with server-side
                    verification.
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-3xl bg-white border border-neutral-200 p-7 sm:p-9 shadow-sm space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-charcoal">
                  Contribute to the Campaign
                </h2>
                <p className="mt-1.5 text-sm text-neutral-600">
                  Every contribution helps build practical digital learning pathways in
                  Ghana.
                </p>
              </div>
              <DonateForm
                minGhs={settings.donationMinGhs}
                maxGhs={settings.donationMaxGhs}
                buttonText={settings.donationButtonText}
                campaignSlug="fundraising-campaign"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
