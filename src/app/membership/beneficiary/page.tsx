import Link from "next/link";
import {
  ArrowRight,
  Building2,
  GraduationCap,
  KeyRound,
  LogIn,
  ShieldCheck,
  Users,
} from "lucide-react";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";
import { getSiteSettings } from "@/lib/settings";
import { getCurrentSession } from "@/lib/auth";
import { formatGhs } from "@/lib/domain";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Beneficiary Membership",
  description:
    "Learn how Affiliate-led Beneficiary Membership works at Nana Bene I Foundation.",
};

export default async function BeneficiaryMembershipPage() {
  const [settings, session] = await Promise.all([
    getSiteSettings(),
    getCurrentSession(),
  ]);

  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Affiliate-Led Enrolment"
        title="Beneficiary Membership"
        subtitle="Beneficiary learners are enrolled by approved, active Affiliate organisations — individual learners do not self-register here."
        breadcrumbLabel="Beneficiary Membership"
      />

      <section className="py-14 sm:py-16 bg-surface">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="rounded-3xl bg-white border-2 border-plum/30 p-7 sm:p-10 shadow-sm space-y-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-plum/12 text-plum flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
                  How Beneficiary Enrolment Works
                </h2>
                <p className="text-base text-neutral-700 leading-relaxed">
                  Only approved Affiliate organisations with an active annual membership
                  can register eligible beneficiaries (configured fee:{" "}
                  <strong>{formatGhs(settings.beneficiaryFeeGhs)} per person per year</strong>
                  ). Individual learners cannot self-register for Beneficiary membership.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
              <div className="rounded-2xl bg-surface border border-neutral-200 p-5 space-y-2">
                <Building2 className="w-5 h-5 text-plum" aria-hidden="true" />
                <h3 className="font-heading text-base font-bold text-charcoal">
                  1. Contact an Approved Affiliate
                </h3>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  Ask your school, Ghanaian NGO, registered international NGO, or
                  district-registered community organisation if they participate as an
                  approved Foundation Affiliate.
                </p>
              </div>

              <div className="rounded-2xl bg-surface border border-neutral-200 p-5 space-y-2">
                <KeyRound className="w-5 h-5 text-coral" aria-hidden="true" />
                <h3 className="font-heading text-base font-bold text-charcoal">
                  2. Receive Your Secure Invite Link
                </h3>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  When an approved affiliate enrols you, you receive a secure one-time
                  set-password invite link. We never email plaintext passwords.
                </p>
              </div>

              <div className="rounded-2xl bg-surface border border-neutral-200 p-5 space-y-2">
                <ShieldCheck className="w-5 h-5 text-charcoal" aria-hidden="true" />
                <h3 className="font-heading text-base font-bold text-charcoal">
                  3. Sign In to Member-Dashboard
                </h3>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  Once activated, you manage your own Member-Dashboard, view your separate
                  Bonjour & WATT E-School statuses, and message Foundation support.
                </p>
              </div>
            </div>

            <div className="pt-4 flex flex-wrap gap-3">
              {session?.user.hasAffiliateProfile || session?.user.role === "affiliate" ? (
                <Link
                  href="/dashboard/affiliate"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-plum hover:bg-charcoal text-white font-bold text-sm transition-colors"
                >
                  <span>Enrol a Beneficiary in Affiliate-Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <Link
                  href="/affiliate-directory"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-plum hover:bg-charcoal text-white font-bold text-sm transition-colors"
                >
                  <span>Browse Approved Affiliates</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}

              <Link
                href="/membership/bronze"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm transition-colors"
              >
                <Users className="w-4 h-4" />
                <span>Join Individually (Bronze Membership)</span>
              </Link>

              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-neutral-300 bg-white hover:border-coral text-charcoal font-semibold text-sm transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Already enrolled? Member Login</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
