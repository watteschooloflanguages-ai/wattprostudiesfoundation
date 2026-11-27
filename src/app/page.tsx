import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  GraduationCap,
  Heart,
  LogIn,
  ShieldCheck,
  Users,
} from "lucide-react";
import { getCurrentSession, getDefaultDashboardForUser } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import { formatGhs } from "@/lib/domain";
import { YouTubeEmbed } from "@/components/YouTubeEmbed";
import { FaqAccordion } from "@/components/FaqAccordion";

export const dynamic = "force-dynamic";

const HOME_FAQ_ITEMS = [
  {
    id: "who-we-support",
    question: "Who does Nana Bene I Foundation support?",
    answer:
      "The Foundation focuses on widening access to digital education, practical technology training, and career pathways for underserved learners in Ghana — especially girls, young people, and persons with disabilities.",
  },
  {
    id: "learning-opportunities",
    question: "What learning opportunities are available?",
    answer:
      "Through our training partner WATT Professional Studies and independent external learning platforms (such as Bonjour E-Learning and WATT E-School), eligible learners may explore practical courses in cybersecurity, artificial intelligence, software development, data analytics, infrastructure and cloud, Microsoft Office, and languages. Course availability, pricing, and eligibility must always be confirmed with the Foundation and the relevant external provider.",
  },
  {
    id: "how-to-apply",
    question: "How do I apply for a scholarship or training programme?",
    answer:
      "Complete the online Application form with your contact details, preferred course categories, institution or organisation (or “None”), and acknowledgement of Foundation rules. Every application is reviewed separately by the Foundation. Submitting an application does not collect payment and does not guarantee a scholarship or training place.",
  },
  {
    id: "how-to-support",
    question: "How can I support a learner?",
    answer:
      "Supporters can make a voluntary donation in GHS through our Donate page via secure Paystack checkout, or participate as an individual Bronze Member or approved Affiliate Organisation. Donations are recorded separately from membership fees.",
  },
  {
    id: "where-to-learn-membership",
    question: "Where can I learn about membership options?",
    answer:
      "Visit Join Membership or Training Partner to compare Bronze Membership (for individuals), Affiliate Membership (for eligible Ghanaian NGOs, registered international NGOs, and district-registered CBOs), and Affiliate-led Beneficiary Membership. Membership, scholarship applications, and learning-platform access are separate processes.",
  },
];

export default async function HomePage() {
  const [session, settings] = await Promise.all([
    getCurrentSession(),
    getSiteSettings(),
  ]);

  const dashboardHref = session ? getDefaultDashboardForUser(session.user) : null;

  return (
    <div className="bg-white">
      {/* Hero Section — Uses home-background.jpeg with accessible dark overlay */}
      <section className="relative overflow-hidden bg-charcoal text-white">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/assets/images/home-background.jpeg')" }}
          role="img"
          aria-label="Learners gathered around a laptop and a wheelchair user working at a computer"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-charcoal/92 via-charcoal/80 to-charcoal/55"
          aria-hidden="true"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-32">
          <div className="max-w-2xl space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-gold/20 border border-gold/40 px-4 py-1.5 text-xs sm:text-sm font-bold uppercase tracking-wider text-gold">
              Help create opportunity
            </span>

            <h1 className="font-heading text-3xl sm:text-5xl lg:text-[3.25rem] font-bold leading-tight text-white">
              Support access to IT learning for girls and people with disabilities.
            </h1>

            <p className="text-base sm:text-lg text-neutral-100 leading-relaxed max-w-xl">
              Your support can help widen access to IT education, practical training and
              learning resources for underserved learners in Ghana.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                href="/donate"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm sm:text-base shadow-lg transition-colors"
              >
                <Heart className="w-4 h-4" aria-hidden="true" />
                <span>Donate Now</span>
              </Link>

              {session && dashboardHref ? (
                <Link
                  href={dashboardHref}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-neutral-100 text-charcoal font-bold text-sm sm:text-base shadow-lg transition-colors"
                >
                  <span>Go to My Dashboard</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/join-membership"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-neutral-100 text-charcoal font-bold text-sm sm:text-base shadow-lg transition-colors"
                  >
                    <span>Join Membership</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-white/40 bg-charcoal/50 hover:bg-charcoal/80 text-white font-semibold text-sm sm:text-base backdrop-blur-xs transition-colors"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>Member Login</span>
                  </Link>
                </>
              )}
            </div>

            <p className="font-accent text-2xl text-gold pt-2">
              Learning today. Building tomorrow.
            </p>
          </div>
        </div>
      </section>

      {/* Clear Participation Paths & Transparency Notice */}
      <section className="py-16 bg-surface border-b border-neutral-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mb-10">
            <p className="text-xs font-bold uppercase tracking-widest text-coral mb-2">
              Clear ways to participate
            </p>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
              Digital education should be inclusive, accessible, and transparent.
            </h2>
            <p className="mt-3 text-neutral-700 leading-relaxed">
              Supporters, individual members, partner organisations, and learners each
              have a distinct way to get involved. Membership, scholarship applications,
              and learning-platform access are separate processes — paying for membership
              or submitting an application does not guarantee a scholarship or training place.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="rounded-2xl bg-white border border-neutral-200 p-6 shadow-xs flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-coral/10 text-coral flex items-center justify-center mb-4">
                  <Heart className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-heading text-lg font-bold text-charcoal">
                  Supporters & Donors
                </h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  Give in GHS to support digital learning resources and practical training
                  for underserved Ghanaian learners. Recorded separately from membership fees.
                </p>
              </div>
              <Link
                href="/donate"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-coral hover:text-coral-dark"
              >
                <span>Support a learner</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="rounded-2xl bg-white border border-neutral-200 p-6 shadow-xs flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-gold/20 text-charcoal flex items-center justify-center mb-4">
                  <Users className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-heading text-lg font-bold text-charcoal">
                  Individual Bronze Members
                </h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  Annual individual membership ({formatGhs(settings.bronzeFeeGhs)}/year)
                  with your own account, inbox, renewal reminders, and learning-platform
                  access requests where eligible.
                </p>
              </div>
              <Link
                href="/membership/bronze"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-coral hover:text-coral-dark"
              >
                <span>Explore Bronze membership</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="rounded-2xl bg-white border border-neutral-200 p-6 shadow-xs flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-plum/12 text-plum flex items-center justify-center mb-4">
                  <Building2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-heading text-lg font-bold text-charcoal">
                  Partner Organisations
                </h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  Eligible Ghanaian NGOs, registered international NGOs, and district CBOs
                  apply for Affiliate review ({formatGhs(settings.affiliateFeeGhs)}/year)
                  to enrol beneficiaries ({formatGhs(settings.beneficiaryFeeGhs)}/person/year).
                </p>
              </div>
              <Link
                href="/membership/affiliate"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-plum hover:text-charcoal"
              >
                <span>Apply as an Affiliate</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="rounded-2xl bg-white border border-neutral-200 p-6 shadow-xs flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-charcoal/8 text-charcoal flex items-center justify-center mb-4">
                  <GraduationCap className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-heading text-lg font-bold text-charcoal">
                  Learners & Applicants
                </h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  Submit a scholarship or training application for Foundation review, or
                  sign in to track your learning-platform access status and continue studying.
                </p>
              </div>
              <Link
                href="/application"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-coral hover:text-coral-dark"
              >
                <span>Apply for training</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Our Work and Videos — Section 4 */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-coral mb-2">
                Our work
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-charcoal">
                Education opens doors to opportunity.
              </h2>
              <p className="mt-3 text-neutral-600 leading-relaxed">
                Watch how learning, practical digital skills, and inclusive training
                pathways can open doors to employment and opportunity in Ghana.
              </p>
            </div>
            <Link
              href="/training-partner"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-plum hover:text-coral transition-colors shrink-0"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Explore our Training Partner</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <YouTubeEmbed
              videoId="A42-YzZdO6U"
              title="Nana Bene I Foundation — Widening Access to Technology Education"
              caption="Learning pathways & opportunity overview"
            />
            <YouTubeEmbed
              videoId="z9epfy2uFzU"
              title="Nana Bene I Foundation — Inclusive IT Skills for Youth and Persons with Disabilities"
              caption="Digital inclusion and practical IT training in Ghana"
            />
          </div>
        </div>
      </section>

      {/* Returning Learners Callout Banner */}
      <section className="py-12 bg-plum text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-widest text-gold">
              Already a member or enrolled learner?
            </p>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-white">
              Sign in to check your learning-platform status and continue studying.
            </h2>
            <p className="text-sm sm:text-base text-neutral-200 leading-relaxed">
              Your Member-Dashboard shows your separate status for Bonjour E-Learning and
              WATT E-School, tracks your annual renewal countdown, lets you message the
              Foundation team, and launches confirmed platforms directly.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href={session && dashboardHref ? dashboardHref : "/login"}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gold hover:bg-amber-400 text-charcoal font-bold text-sm transition-colors"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>{session ? "Open Member-Dashboard" : "Member Login"}</span>
            </Link>
            <Link
              href="/forgot-password"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-white/30 hover:bg-white/10 text-white font-semibold text-sm transition-colors"
            >
              Reset Password
            </Link>
          </div>
        </div>
      </section>

      {/* Homepage FAQ Preview — Section 4 */}
      <section className="py-16 sm:py-20 bg-surface">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <p className="text-xs font-bold uppercase tracking-widest text-coral mb-2">
              Frequently asked questions
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-charcoal">
              Learn, apply and get involved.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-neutral-600 max-w-2xl mx-auto">
              Course availability and eligibility must be confirmed with the Foundation
              and external providers. Applications are reviewed, and submitting an
              application does not guarantee a scholarship or training place.
            </p>
          </div>

          <FaqAccordion items={HOME_FAQ_ITEMS} defaultOpenFirst />

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl bg-white border border-neutral-200 p-5">
            <div className="flex items-center gap-3 text-sm text-neutral-700">
              <ShieldCheck className="w-5 h-5 text-plum shrink-0" aria-hidden="true" />
              <span>
                Want full answers on membership dates, cancellations, funding, and
                programme rules?
              </span>
            </div>
            <Link
              href="/faqs"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-charcoal hover:bg-coral text-white text-sm font-bold transition-colors shrink-0"
            >
              <span>View all FAQs</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-10 text-center">
            <p className="inline-flex items-center gap-2 text-xs text-neutral-500">
              <CheckCircle2 className="w-4 h-4 text-coral" aria-hidden="true" />
              <span>
                Nana Bene I Foundation —{" "}
                <strong className="text-charcoal">Learning today. Building tomorrow.</strong>
              </span>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
