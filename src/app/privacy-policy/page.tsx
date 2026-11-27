import Link from "next/link";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";

export const metadata = {
  title: "Privacy Policy",
  description:
    "How Nana Bene I Foundation collects, protects, and uses personal information for memberships, scholarship applications, and donations.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Data Protection"
        title="Privacy Policy"
        subtitle="How we respectfully protect and use the personal information you share with Nana Bene I Foundation."
        breadcrumbLabel="Privacy Policy"
      />

      <section className="py-14 bg-surface">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-white border border-neutral-200 p-7 sm:p-10 shadow-xs space-y-6 text-sm sm:text-base text-neutral-700 leading-relaxed">
            <div>
              <h2 className="font-heading text-xl font-bold text-charcoal mb-2">
                1. Information We Collect
              </h2>
              <p>
                We collect only the details necessary to administer your account,
                membership, affiliate review, beneficiary enrolment, scholarship
                application review, or donation receipt — including your name, email
                address, phone number, organisation registration details (for Affiliates),
                and course preferences.
              </p>
            </div>

            <div>
              <h2 className="font-heading text-xl font-bold text-charcoal mb-2">
                2. How We Use Information
              </h2>
              <p>
                Information is used to verify membership payments via Paystack, review
                affiliate and scholarship applications, coordinate separately confirmed
                learning-platform access with external providers when you request it, send
                essential account notices and renewal reminders, and respond to your
                support messages.
              </p>
            </div>

            <div>
              <h2 className="font-heading text-xl font-bold text-charcoal mb-2">
                3. Optional SMS Copies & Directory Consent
              </h2>
              <p>
                SMS copies of messages and reminders are strictly opt-in and can be turned
                off at any time in your Member-Dashboard. Affiliate organisations appear
                in the public Affiliate Directory only if they explicitly consent, are
                approved, and maintain an active membership.
              </p>
            </div>

            <div>
              <h2 className="font-heading text-xl font-bold text-charcoal mb-2">
                4. Security & Password Protection
              </h2>
              <p>
                Passwords are stored exclusively using strong one-way cryptographic
                hashing and are never sent or displayed in plaintext. Beneficiary accounts
                are activated through time-limited one-time set-password links. Sensitive
                administrative actions are recorded in an internal audit log.
              </p>
            </div>

            <div>
              <h2 className="font-heading text-xl font-bold text-charcoal mb-2">
                5. Contact for Privacy Enquiries
              </h2>
              <p>
                To request correction or deletion of your personal data or update
                communication preferences, sign in to your Member-Dashboard or{" "}
                <Link href="/contact-us" className="text-coral font-bold hover:underline">
                  contact the Foundation team
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
