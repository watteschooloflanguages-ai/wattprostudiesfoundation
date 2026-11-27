import Link from "next/link";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";

export const metadata = {
  title: "Terms of Use",
  description:
    "Terms of Use governing accounts, memberships, scholarship applications, donations, and external training platforms at Nana Bene I Foundation.",
};

export default function TermsOfUsePage() {
  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Policies & Governance"
        title="Terms of Use"
        subtitle="Clear, plain-language rules governing participation on foundation.wattprostudies.com."
        breadcrumbLabel="Terms of Use"
      />

      <section className="py-14 bg-surface">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-white border border-neutral-200 p-7 sm:p-10 shadow-xs space-y-6 text-sm sm:text-base text-neutral-700 leading-relaxed">
            <div>
              <h2 className="font-heading text-xl font-bold text-charcoal mb-2">
                1. Separation of Processes & No Guarantees
              </h2>
              <p>
                Membership registration, scholarship or training applications, voluntary
                donations, and external learning-platform access are separate processes.
                Paying a membership fee, making a donation, or submitting an application
                does not guarantee a scholarship award, training place, certificate, or
                uninterrupted access to any third-party platform.
              </p>
            </div>

            <div>
              <h2 className="font-heading text-xl font-bold text-charcoal mb-2">
                2. Membership Terms & Renewals
              </h2>
              <p>
                Bronze, Affiliate, and Affiliate-enrolled Beneficiary memberships run for
                one year according to the Foundation’s active renewal policy configured in
                site settings. Affiliate applications are subject to administrative
                review; only approved Affiliates with an active annual membership may
                enrol eligible beneficiaries.
              </p>
            </div>

            <div>
              <h2 className="font-heading text-xl font-bold text-charcoal mb-2">
                3. Independent External Learning Platforms
              </h2>
              <p>
                External platforms such as Bonjour E-Learning and WATT E-School are
                operated independently by their respective providers. Course catalogues,
                promotional fees, access durations, and certificate arrangements are
                controlled by those providers and may change. Access is reviewed and
                confirmed independently for each platform — approval for one platform
                never grants automatic access to another.
              </p>
            </div>

            <div>
              <h2 className="font-heading text-xl font-bold text-charcoal mb-2">
                4. Account Security & Conduct
              </h2>
              <p>
                Account holders must provide accurate registration details, maintain
                confidentiality of their password, and avoid creating duplicate accounts.
                The Foundation reserves the right to suspend or revoke accounts involved
                in misrepresentation or misuse.
              </p>
            </div>

            <div>
              <h2 className="font-heading text-xl font-bold text-charcoal mb-2">
                5. Payments & Voluntary Donations
              </h2>
              <p>
                Payments and donations are processed in Ghana Cedis (GHS) via Paystack and
                confirmed strictly through server-side verification and signed webhooks.
                Donations are voluntary contributions recorded separately from membership
                revenue.
              </p>
            </div>

            <p className="text-xs text-neutral-500 pt-4 border-t border-neutral-100">
              Questions regarding these Terms of Use? Please{" "}
              <Link href="/contact-us" className="text-coral font-bold hover:underline">
                contact the Foundation team
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
