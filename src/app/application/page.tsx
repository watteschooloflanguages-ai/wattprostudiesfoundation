import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";
import { ApplicationForm } from "@/components/ApplicationForm";
import { getSiteSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Application",
  description:
    "Apply for scholarship and training opportunities in technology and other professional fields with Nana Bene I Foundation.",
};

export default async function ApplicationPage() {
  const settings = await getSiteSettings();

  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Scholarship & Training Review"
        title="Apply for scholarship and training opportunities in technology and other professional fields."
        breadcrumbLabel="Application"
      />

      <section className="py-14 sm:py-16 bg-surface">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="rounded-2xl bg-white border border-neutral-200 p-5 sm:p-6 flex items-start gap-3.5 shadow-2xs">
            <ShieldCheck className="w-6 h-6 text-plum shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm text-neutral-700 space-y-1.5">
              <p className="font-bold text-charcoal">
                Separate from Membership & Payments
              </p>
              <p>
                Membership, scholarship applications, and learning-platform access are
                separate processes. You do not pay on this form, and submitting an
                application does not guarantee a scholarship or training place. Looking to
                join as a member instead?{" "}
                <Link href="/join-membership" className="font-bold text-coral hover:underline">
                  Explore Join Membership
                </Link>
                .
              </p>
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-neutral-200 p-7 sm:p-10 shadow-sm">
            <ApplicationForm
              subscriptionOptions={settings.applicationSubscriptionOptions}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
