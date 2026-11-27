import Link from "next/link";
import { CheckCircle2, Info, LogIn } from "lucide-react";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";
import { BronzeRegistrationForm } from "@/components/BronzeRegistrationForm";
import { getSiteSettings } from "@/lib/settings";
import { getCurrentSession } from "@/lib/auth";
import { formatGhs } from "@/lib/domain";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Bronze Membership",
  description:
    "Register for individual Bronze Membership with Nana Bene I Foundation to support inclusive IT learning and manage your member account.",
};

const BRONZE_BENEFITS = [
  "Secure account and payment history.",
  "Foundation messages in the member inbox (plus two-way messaging with Foundation Admin).",
  "Request library or learning-platform access where eligible (tracked separately per platform).",
  "Renew online when due, with automatic renewal countdown reminders.",
  "Receive Foundation and training-partner updates.",
];

export default async function BronzeMembershipPage() {
  const [settings, session] = await Promise.all([
    getSiteSettings(),
    getCurrentSession(),
  ]);

  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Individual Membership"
        title="Bronze Membership"
        subtitle="For individuals who want to support access to IT learning and manage their own annual membership."
        breadcrumbLabel="Bronze Membership"
      />

      <section className="py-14 sm:py-16 bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Advantages & Transparency Card */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-3xl bg-white border border-neutral-200 p-7 shadow-xs space-y-5">
              <div className="flex items-center gap-4">
                <img
                  src="/assets/images/bronze-membership.webp"
                  alt="Bronze membership emblem"
                  className="w-20 h-20 object-contain shrink-0"
                />
                <div>
                  <span className="inline-block rounded-full bg-gold/25 text-charcoal px-3 py-1 text-xs font-bold uppercase">
                    Annual Individual Plan
                  </span>
                  <p className="mt-1 font-heading text-3xl font-bold text-coral">
                    {formatGhs(settings.bronzeFeeGhs)}
                    <span className="text-sm font-normal text-neutral-500"> / year</span>
                  </p>
                </div>
              </div>

              <p className="text-sm text-neutral-700 leading-relaxed">
                Bronze membership is for individuals who want to support access to IT
                learning and manage their own membership. The medal emblem represents the
                Bronze membership tier only — not an award, certificate, or scholarship
                promise.
              </p>

              <div className="space-y-2.5">
                <h2 className="font-heading text-lg font-bold text-charcoal">
                  Member Benefits
                </h2>
                <ul className="space-y-2.5 text-sm text-neutral-700">
                  {BRONZE_BENEFITS.map((b) => (
                    <li key={b} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs sm:text-sm text-amber-950 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  <strong>Important:</strong> Membership does not guarantee a scholarship
                  or training place. Course access on Bonjour E-Learning and WATT E-School
                  is requested and confirmed separately under current programme and
                  provider terms.
                </span>
              </div>

              <div className="pt-1">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 text-sm font-bold text-plum hover:text-coral transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Member login</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Registration Form */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-white border border-neutral-200 p-7 sm:p-9 shadow-sm space-y-6">
              <div>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
                  Register for Bronze
                </h2>
                <p className="mt-1.5 text-sm text-neutral-600">
                  Create your secure account with email and password, then complete your
                  annual GHS fee through Paystack.
                </p>
              </div>
              <BronzeRegistrationForm
                bronzeFeeGhs={settings.bronzeFeeGhs}
                isSignedIn={Boolean(session)}
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
