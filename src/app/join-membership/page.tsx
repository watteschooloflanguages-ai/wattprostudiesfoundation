import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  GraduationCap,
  Info,
  LogIn,
  ShieldCheck,
  Users,
} from "lucide-react";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";
import { getSiteSettings } from "@/lib/settings";
import { formatGhs } from "@/lib/domain";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Join Membership",
  description:
    "Explore Bronze Membership, Affiliate Membership for organisations, and Affiliate-led Beneficiary Membership with Nana Bene I Foundation.",
};

export default async function JoinMembershipPage() {
  const settings = await getSiteSettings();
  const renewalDesc =
    settings.renewalPolicy === "calendar_year"
      ? "Calendar year (January 1 – December 31)"
      : "One full year from payment verification";

  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Membership Pathways"
        title="Join Membership"
        subtitle="Three clear participation paths — each with a one-year membership term and transparent rules."
      />

      <section className="py-14 sm:py-16 bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {/* Important Clarifications */}
          <div className="rounded-2xl bg-white border border-neutral-200 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-plum shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm text-neutral-700 space-y-1">
                <p>
                  <strong className="text-charcoal">Membership term:</strong> Memberships
                  run for one year ({renewalDesc}). Affiliate applications require
                  administrative review before Affiliate membership activation and
                  beneficiary enrolment.
                </p>
                <p>
                  Membership, scholarship applications, and learning-platform access are
                  separate processes. Paying for membership does not guarantee a
                  scholarship or training place.
                </p>
              </div>
            </div>
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-charcoal hover:bg-coral text-white text-sm font-bold transition-colors shrink-0"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Already a member? Sign in</span>
            </Link>
          </div>

          {/* Three Separate Membership Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
            {/* Path 1: Bronze */}
            <div className="rounded-3xl bg-white border-2 border-gold/60 p-7 shadow-sm flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/25 px-3 py-1 text-xs font-bold uppercase tracking-wider text-charcoal">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Individuals</span>
                  </span>
                  <img
                    src="/assets/images/bronze-membership.webp"
                    alt="Bronze membership medal graphic"
                    className="w-12 h-12 object-contain"
                  />
                </div>
                <h2 className="font-heading text-2xl font-bold text-charcoal">
                  Bronze Membership
                </h2>
                <p className="font-heading text-3xl font-bold text-coral">
                  {formatGhs(settings.bronzeFeeGhs)}
                  <span className="text-sm font-normal text-neutral-500"> / year</span>
                </p>
                <p className="text-sm text-neutral-700 leading-relaxed">
                  For individuals who want to support access to IT learning and manage
                  their own annual membership, inbox, renewal reminders, and platform
                  access requests.
                </p>
                <ul className="space-y-2 text-sm text-neutral-700 pt-2">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                    <span>Secure personal account & payment history</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                    <span>Request Bonjour or WATT E-School access where eligible</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                    <span>Renew online via Paystack when due</span>
                  </li>
                </ul>
              </div>
              <div className="pt-6 space-y-2.5">
                <Link
                  href="/membership/bronze"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm transition-colors"
                >
                  <span>Register for Bronze</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Path 2: Affiliate */}
            <div className="rounded-3xl bg-white border-2 border-plum/40 p-7 shadow-sm flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-plum/12 px-3 py-1 text-xs font-bold uppercase tracking-wider text-plum">
                    <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Organisations</span>
                  </span>
                  <img
                    src="/assets/images/affiliate-membership.png"
                    alt="Affiliate Membership handshake emblem"
                    className="w-12 h-12 object-contain rounded-lg"
                  />
                </div>
                <h2 className="font-heading text-2xl font-bold text-charcoal">
                  Affiliate Membership
                </h2>
                <p className="font-heading text-3xl font-bold text-plum">
                  {formatGhs(settings.affiliateFeeGhs)}
                  <span className="text-sm font-normal text-neutral-500"> / year</span>
                </p>
                <p className="text-sm text-neutral-700 leading-relaxed">
                  For eligible Ghanaian NGOs, international NGOs registered in Ghana, and
                  district-registered community-based organisations supporting learners.
                </p>
                <ul className="space-y-2 text-sm text-neutral-700 pt-2">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-plum shrink-0 mt-0.5" />
                    <span>Administrative review & verification process</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-plum shrink-0 mt-0.5" />
                    <span>
                      Enrol eligible beneficiaries ({formatGhs(settings.beneficiaryFeeGhs)}
                      /person/year) once approved & active
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-plum shrink-0 mt-0.5" />
                    <span>Optional listing in the public Affiliate Directory</span>
                  </li>
                </ul>
              </div>
              <div className="pt-6 space-y-2.5">
                <Link
                  href="/membership/affiliate"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-plum hover:bg-charcoal text-white font-bold text-sm transition-colors"
                >
                  <span>Apply for Affiliate Membership</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Path 3: Beneficiary */}
            <div className="rounded-3xl bg-white border border-neutral-200 p-7 shadow-sm flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-charcoal">
                    <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Affiliate-Led</span>
                  </span>
                  <ShieldCheck className="w-10 h-10 text-neutral-400" aria-hidden="true" />
                </div>
                <h2 className="font-heading text-2xl font-bold text-charcoal">
                  Beneficiary Membership
                </h2>
                <p className="font-heading text-3xl font-bold text-charcoal">
                  {formatGhs(settings.beneficiaryFeeGhs)}
                  <span className="text-sm font-normal text-neutral-500">
                    {" "}
                    / learner / year
                  </span>
                </p>
                <p className="text-sm text-neutral-700 leading-relaxed">
                  For a learner enrolled by an approved, active Affiliate organisation.{" "}
                  <strong>Individual learners do not self-register</strong> for
                  Beneficiary membership.
                </p>
                <ul className="space-y-2 text-sm text-neutral-700 pt-2">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-charcoal shrink-0 mt-0.5" />
                    <span>Ask your school, NGO, or approved affiliate organisation</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-charcoal shrink-0 mt-0.5" />
                    <span>Secure set-password invite link for your own Member account</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-charcoal shrink-0 mt-0.5" />
                    <span>Access Member-Dashboard & track platform status</span>
                  </li>
                </ul>
              </div>
              <div className="pt-6 space-y-2.5">
                <Link
                  href="/membership/beneficiary"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-neutral-300 bg-surface hover:border-coral hover:text-coral text-charcoal font-bold text-sm transition-colors"
                >
                  <span>How Beneficiary enrolment works</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/affiliate-directory"
                  className="w-full inline-flex items-center justify-center text-xs font-semibold text-plum hover:underline"
                >
                  Find an approved Affiliate in the Directory
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
