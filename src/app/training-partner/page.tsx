import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Info,
  Laptop,
  ShieldAlert,
  Users,
} from "lucide-react";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";
import { YouTubeEmbed } from "@/components/YouTubeEmbed";
import { getSiteSettings } from "@/lib/settings";
import { formatGhs } from "@/lib/domain";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Training Partner",
  description:
    "Explore Nana Bene I Foundation’s official training partner WATT Professional Studies, independent learning platforms Bonjour E-Learning and WATT E-School, and membership options.",
};

const LANGUAGE_TOPICS = [
  "French",
  "English",
  "Spanish",
  "German",
  "Portuguese",
  "Italian",
  "Chinese",
  "Arabic",
  "American and British Sign Language",
  "Body language",
  "Child language development",
  "Speech therapy",
  "Child counselling",
];

const IT_CAREER_TOPICS = [
  "Artificial intelligence",
  "Cybersecurity",
  "Software development",
  "Data analytics",
  "Infrastructure and cloud",
  "Microsoft Office",
];

const TRAINING_PROVIDER_LOGOS = [
  { src: "/assets/images/partner-aws.png", alt: "AWS" },
  { src: "/assets/images/partner-cisco.png", alt: "Cisco" },
  { src: "/assets/images/partner-comptia.png", alt: "CompTIA" },
  { src: "/assets/images/partner-ec-council.png", alt: "EC-Council" },
  { src: "/assets/images/partner-isc2.png", alt: "ISC2" },
  { src: "/assets/images/partner-it-specialist.png", alt: "IT Specialist" },
  { src: "/assets/images/partner-microsoft.png", alt: "Microsoft" },
  { src: "/assets/images/partner-pmi.png", alt: "Project Management Institute" },
  { src: "/assets/images/partner-vmware.png", alt: "VMware" },
  { src: "/assets/images/partner-psi.png", alt: "Professional Studies Institute" },
  { src: "/assets/images/partner-pearson.png", alt: "Pearson" },
] as const;

const CORE_VALUES = [
  {
    title: "Empowerment and inclusion",
    text: "Create pathways for underrepresented groups to participate in technology and pursue careers.",
  },
  {
    title: "Financial support",
    text: "Reduce financial barriers for motivated learners.",
  },
  {
    title: "Skill development",
    text: "Encourage mentorship, networking, and practical learning.",
  },
  {
    title: "Future focus",
    text: "Prepare future IT leaders to contribute to innovation and national development.",
  },
];

export default async function TrainingPartnerPage() {
  const settings = await getSiteSettings();

  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Education & Partner Platforms"
        title="Training Partner"
        subtitle="Bridging the digital divide through education, innovation and opportunity."
      />

      {/* Important Video Section */}
      <section className="py-14 sm:py-16 bg-surface border-b border-neutral-200/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="inline-block rounded-full bg-coral/12 text-coral px-3.5 py-1 text-xs font-bold uppercase tracking-widest">
              Important video
            </span>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-charcoal">
              A must-watch opportunity to learn
            </h2>
            <p className="text-base text-neutral-700 leading-relaxed">
              Knowledge creates opportunities, inspires change and opens doors. Take a few
              minutes to watch and discover something worth knowing.
            </p>
          </div>
          <YouTubeEmbed
            videoId="A42-YzZdO6U"
            title="A must-watch opportunity to learn — Nana Bene I Foundation"
            caption="Discover how technology learning can open new pathways"
          />
        </div>
      </section>

      {/* Foundation Positioning Introduction */}
      <section className="py-14 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-plum text-white p-8 sm:p-12 shadow-md flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="max-w-3xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-gold">
                Training partner
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold leading-snug">
                Bridging the digital divide through education, innovation and opportunity.
              </h2>
              <p className="text-base text-neutral-100 leading-relaxed">
                We work to make technology education, professional training and career
                development more accessible to Ghanaian youth, girls and persons with
                disabilities.
              </p>
            </div>
            <Link
              href="/join-membership"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gold hover:bg-amber-400 text-charcoal font-bold text-sm sm:text-base shrink-0 transition-colors"
            >
              <span>Explore membership options</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Our Overview, Vision, Mission, and Values — Uses foundation-partner.jpg without unconfirmed name */}
      <section className="py-14 sm:py-16 bg-surface border-y border-neutral-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-3xl overflow-hidden border border-neutral-200 bg-white shadow-sm">
                <img
                  src="/assets/images/foundation-partner.jpg"
                  alt="Community leadership in traditional Ghanaian kente cloth seated in a local setting"
                  loading="lazy"
                  className="w-full h-auto object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-coral mb-2">
                  Our overview
                </p>
                <h2 className="font-heading text-3xl font-bold text-charcoal">
                  Grounded in Ghanaian community and inclusive opportunity
                </h2>
                <p className="mt-3 text-base text-neutral-700 leading-relaxed">
                  Our sponsorship programmes aim to reduce financial barriers in IT and
                  related fields while supporting structured online learning, mentorship,
                  and professional development. External learning platforms are operated
                  by their respective providers — the Foundation does not operate partner
                  platforms directly and coordinates access subject to provider terms.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="rounded-2xl bg-white border border-neutral-200 p-5 shadow-2xs">
                  <h3 className="font-heading text-lg font-bold text-plum mb-2">
                    Our Vision
                  </h3>
                  <p className="text-sm text-neutral-700 leading-relaxed">
                    To help break barriers to employment through IT career sponsorship and
                    learning opportunities for Ghanaian youth, especially girls and
                    persons with disabilities.
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-neutral-200 p-5 shadow-2xs">
                  <h3 className="font-heading text-lg font-bold text-coral mb-2">
                    Our Mission
                  </h3>
                  <p className="text-sm text-neutral-700 leading-relaxed">
                    We aim to empower underserved learners by widening access to
                    education, supporting inclusion, fostering technology skills and
                    encouraging mentorship and career development.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {CORE_VALUES.map((val) => (
              <div
                key={val.title}
                className="rounded-2xl bg-white border border-neutral-200 p-5"
              >
                <h3 className="font-heading text-base font-bold text-charcoal">
                  {val.title}
                </h3>
                <p className="mt-1.5 text-sm text-neutral-600 leading-relaxed">
                  {val.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WATT Professional Studies — Uses watt-partner.png */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <div className="rounded-3xl overflow-hidden border border-neutral-200 shadow-sm bg-white">
                <img
                  src="/assets/images/watt-partner.png"
                  alt="Learners gathered around a laptop studying together"
                  className="w-full h-auto object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-6 space-y-4">
              <span className="inline-block rounded-full bg-plum/10 text-plum px-3.5 py-1 text-xs font-bold uppercase tracking-wider">
                Official Training Partner
              </span>
              <h2 className="font-heading text-3xl font-bold text-charcoal">
                WATT Professional Studies
              </h2>
              <p className="text-base text-neutral-700 leading-relaxed">
                WATT Professional Studies is the Foundation’s official training partner.
                It supports our educational mission through online learning programmes and
                professional development opportunities designed to help learners build
                practical skills for modern careers.
              </p>
              <p className="text-sm text-neutral-600">
                WATT Professional Studies operates its own independent training services
                and terms.
              </p>
              <div className="pt-2">
                <a
                  href={settings.wattProStudiesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-plum hover:bg-charcoal text-white font-bold text-sm transition-colors"
                >
                  <span>Learn more about WATT</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bonjour E-Learning — Uses bonjour-banner.png */}
      <section className="py-16 bg-surface border-y border-neutral-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="rounded-3xl overflow-hidden border border-neutral-200 shadow-sm bg-white">
            <img
              src="/assets/images/bonjour-banner.png"
              alt="Interactive E-Learning Courses to Help Advance Your Business — Bonjour e-learning banner"
              className="w-full h-auto object-contain"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-4">
              <span className="inline-block rounded-full bg-coral/10 text-coral px-3.5 py-1 text-xs font-bold uppercase tracking-wider">
                Independent Learning Platform 1
              </span>
              <h2 className="font-heading text-3xl font-bold text-charcoal">
                Bonjour E-Learning
              </h2>
              <p className="text-base text-neutral-700 leading-relaxed">
                Bonjour E-Learning is an external learning provider that advertises a
                catalogue of more than 2,500 courses across business, technology, and
                professional subjects. Course availability, catalogue size, and prices may
                change over time and should always be confirmed directly with the provider.
              </p>
              <div className="pt-2">
                <a
                  href={settings.bonjourUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm transition-colors"
                >
                  <span>Explore Bonjour courses</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-2">
                <Award className="w-6 h-6 text-plum" aria-hidden="true" />
                <h3 className="font-heading text-lg font-bold text-charcoal">
                  Accreditation & Certification
                </h3>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  Certificates and course accreditation depend strictly on the external
                  provider’s individual course terms and current arrangements.
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-2">
                <BookOpen className="w-6 h-6 text-coral" aria-hidden="true" />
                <h3 className="font-heading text-lg font-bold text-charcoal">
                  Affordable Learning
                </h3>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  Provider promotional pricing and course access windows may change at any
                  time; verify current fees and terms before enrolling.
                </p>
              </div>
            </div>
          </div>

          {/* Bronze Membership Offer beside medal graphic */}
          <div className="rounded-3xl bg-white border-2 border-gold/50 p-6 sm:p-8 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-3 flex flex-col items-center text-center">
              <img
                src="/assets/images/bronze-membership.webp"
                alt="Bronze membership visual emblem"
                className="w-28 h-28 object-contain"
              />
              <span className="mt-2 text-xs text-neutral-500">
                Membership tier emblem (not an award or scholarship guarantee)
              </span>
            </div>
            <div className="md:col-span-6 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="font-heading text-2xl font-bold text-charcoal">
                  Bronze Membership
                </h3>
                <span className="rounded-full bg-gold/25 text-charcoal px-3 py-1 text-sm font-bold">
                  {formatGhs(settings.bronzeFeeGhs)} / year
                </span>
              </div>
              <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                Eligible Bronze members may select five courses under the programme,
                subject to current Foundation programme rules and external provider terms.
                Platform access is requested separately from your Member-Dashboard and
                confirmed per platform.
              </p>
            </div>
            <div className="md:col-span-3 flex md:justify-end">
              <Link
                href="/membership/bronze"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm transition-colors w-full md:w-auto"
              >
                <span>Join as a Bronze member</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* WATT E-School — Uses watt-eschool-banner.png ONLY here */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="rounded-3xl overflow-hidden border border-neutral-200 shadow-sm bg-white">
            <img
              src="/assets/images/watt-eschool-banner.png"
              alt="WATT E-School — Start learning from the best platform banner"
              className="w-full h-auto object-contain"
            />
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm text-amber-900 flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
            <span>
              <strong>Independence notice:</strong> WATT E-School is operated independently
              by its provider. Any third-party software names or imagery appearing on the
              provider’s course banner (including Microsoft) describe training topics only
              and do not imply Microsoft endorses Nana Bene I Foundation or this programme.
            </span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-3xl space-y-2">
              <span className="inline-block rounded-full bg-plum/10 text-plum px-3.5 py-1 text-xs font-bold uppercase tracking-wider">
                Independent Learning Platform 2
              </span>
              <h2 className="font-heading text-3xl font-bold text-charcoal">
                WATT E-School
              </h2>
              <p className="text-base text-neutral-700 leading-relaxed">
                Online courses can be taken at the learner’s own pace. Course availability,
                promotional offers, and ongoing access terms are controlled strictly by the
                external provider. Approval for WATT E-School is managed independently from
                Bonjour E-Learning.
              </p>
            </div>
            <a
              href={settings.wattEschoolUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-plum hover:bg-charcoal text-white font-bold text-sm shrink-0 transition-colors"
            >
              <span>Visit WATT E-School</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>

          {/* Topic Lists */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-neutral-200 bg-surface p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Globe className="w-5 h-5 text-plum" aria-hidden="true" />
                <h3 className="font-heading text-xl font-bold text-charcoal">
                  Languages & Communication
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {LANGUAGE_TOPICS.map((topic) => (
                  <span
                    key={topic}
                    className="rounded-full bg-white border border-neutral-200 px-3.5 py-1.5 text-sm text-charcoal font-medium"
                  >
                    {topic}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-surface p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Laptop className="w-5 h-5 text-coral" aria-hidden="true" />
                <h3 className="font-heading text-xl font-bold text-charcoal">
                  IT Career Training
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {IT_CAREER_TOPICS.map((topic) => (
                  <span
                    key={topic}
                    className="rounded-full bg-white border border-neutral-200 px-3.5 py-1.5 text-sm text-charcoal font-medium"
                  >
                    {topic}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Flexible Learning, Course Offer, Access Terms Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-2xl border border-neutral-200 p-5 space-y-2">
              <Clock className="w-5 h-5 text-coral" aria-hidden="true" />
              <h3 className="font-heading text-lg font-bold text-charcoal">
                Flexible Self-Paced Learning
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Study online at your own pace from home, school, or community hubs on
                available devices.
              </p>
            </div>
            <div className="rounded-2xl border border-neutral-200 p-5 space-y-2">
              <BookOpen className="w-5 h-5 text-plum" aria-hidden="true" />
              <h3 className="font-heading text-lg font-bold text-charcoal">
                Course Offers & Promotions
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Course catalogues, promotions, and any certificate options depend on
                current provider offers and are subject to change.
              </p>
            </div>
            <div className="rounded-2xl border border-neutral-200 p-5 space-y-2">
              <ShieldAlert className="w-5 h-5 text-charcoal" aria-hidden="true" />
              <h3 className="font-heading text-lg font-bold text-charcoal">
                Provider Access Terms
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Ongoing account access duration and platform rules are set by the external
                provider and confirmed independently in your Member-Dashboard.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Technology & Certification Partners */}
      <section className="py-14 sm:py-16 bg-white border-b border-neutral-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-8">
            <p className="text-xs font-bold uppercase tracking-widest text-coral mb-2">
              Career-ready learning
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-charcoal">
              Technology pathways and professional certifications
            </h2>
            <p className="mt-3 text-sm sm:text-base text-neutral-600 leading-relaxed">
              Explore learning topics inspired by leading technology providers and
              certification organisations. Provider names indicate learning areas only
              and do not imply endorsement or guaranteed certification.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 sm:gap-5">
            {TRAINING_PROVIDER_LOGOS.map((provider) => (
              <div
                key={provider.src}
                className="min-h-28 sm:min-h-32 rounded-2xl border border-neutral-200 bg-white p-4 flex items-center justify-center shadow-2xs"
                title={provider.alt}
              >
                <img
                  src={provider.src}
                  alt={provider.alt}
                  loading="lazy"
                  className="max-h-20 max-w-full w-auto object-contain"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Affiliate Membership & Beneficiaries — Uses affiliate-membership.png */}
      <section className="py-16 bg-surface border-y border-neutral-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 flex justify-center">
              <div className="rounded-3xl bg-white border border-neutral-200 p-6 shadow-sm max-w-sm w-full">
                <img
                  src="/assets/images/affiliate-membership.png"
                  alt="Affiliate Membership handshake emblem"
                  className="w-full h-auto object-contain rounded-xl"
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <span className="inline-block rounded-full bg-plum/10 text-plum px-3.5 py-1 text-xs font-bold uppercase tracking-wider">
                Organisational Partnerships
              </span>
              <h2 className="font-heading text-3xl font-bold text-charcoal">
                Affiliate Membership & Beneficiaries
              </h2>
              <p className="text-base text-neutral-700 leading-relaxed">
                Affiliate Membership is designed for eligible organisations that support
                Nana Bene I Foundation’s mission and enrol eligible beneficiaries into
                inclusive learning pathways. All affiliate applications undergo
                administrative review.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-white border border-neutral-200 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Annual Affiliate Fee
                  </p>
                  <p className="mt-1 font-heading text-2xl font-bold text-charcoal">
                    {formatGhs(settings.affiliateFeeGhs)}
                    <span className="text-sm font-normal text-neutral-500"> / year</span>
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-neutral-200 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Beneficiary Enrolment Fee
                  </p>
                  <p className="mt-1 font-heading text-2xl font-bold text-charcoal">
                    {formatGhs(settings.beneficiaryFeeGhs)}
                    <span className="text-sm font-normal text-neutral-500">
                      {" "}
                      / person / year
                    </span>
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-heading text-lg font-bold text-charcoal">
                  Eligible Organisation Types
                </h3>
                <ul className="space-y-2 text-sm text-neutral-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                    <span>Ghanaian NGOs.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                    <span>International NGOs registered in Ghana.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                    <span>
                      Community-based organisations registered with the relevant district
                      authorities.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl bg-white border border-plum/25 p-4 text-sm text-neutral-700">
                <strong className="text-plum">Beneficiary Enrolment Rule:</strong> Only
                approved affiliates with an active membership can enrol eligible
                beneficiaries. Individual learners do not self-register for Beneficiary
                membership — please ask your school, NGO, or approved affiliate
                organisation.
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/membership/affiliate"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm transition-colors"
                >
                  <span>Affiliate Registration</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/affiliate-directory"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-neutral-300 bg-white hover:border-plum text-charcoal hover:text-plum font-semibold text-sm transition-colors"
                >
                  <span>View Affiliate Directory</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final Call to Action — Section 6 */}
      <section className="py-16 sm:py-20 bg-charcoal text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-gold">
              Be part of the digital transformation
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-white">
              Start your learning journey today
            </h2>
            <p className="text-base text-neutral-200">
              Help create learning opportunities for Ghanaian youth, girls, persons with
              disabilities and underserved communities.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl bg-white/8 border border-white/15 p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-2.5">
                <Users className="w-7 h-7 text-gold" aria-hidden="true" />
                <h3 className="font-heading text-xl font-bold text-white">
                  Bronze Membership
                </h3>
                <p className="text-sm text-neutral-300">
                  For individuals managing their own annual account (
                  {formatGhs(settings.bronzeFeeGhs)}/year).
                </p>
              </div>
              <Link
                href="/membership/bronze"
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm transition-colors"
              >
                <span>Join as a Bronze member</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="rounded-2xl bg-white/8 border border-white/15 p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-2.5">
                <Building2 className="w-7 h-7 text-gold" aria-hidden="true" />
                <h3 className="font-heading text-xl font-bold text-white">
                  Affiliate Membership
                </h3>
                <p className="text-sm text-neutral-300">
                  For eligible NGOs & district CBOs (subject to review;{" "}
                  {formatGhs(settings.affiliateFeeGhs)}/year).
                </p>
              </div>
              <Link
                href="/membership/affiliate"
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gold hover:bg-amber-400 text-charcoal font-bold text-sm transition-colors"
              >
                <span>Register as an Affiliate</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="rounded-2xl bg-white/8 border border-white/15 p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-2.5">
                <BookOpen className="w-7 h-7 text-gold" aria-hidden="true" />
                <h3 className="font-heading text-xl font-bold text-white">
                  Beneficiary Membership
                </h3>
                <p className="text-sm text-neutral-300">
                  Affiliate-led enrolment ({formatGhs(settings.beneficiaryFeeGhs)}
                  /person/year). Learners do not self-register — ask your school, NGO, or
                  approved affiliate.
                </p>
              </div>
              <Link
                href="/membership/beneficiary"
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-white/30 hover:bg-white/10 text-white font-bold text-sm transition-colors"
              >
                <span>How Beneficiary enrolment works</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="text-center pt-2">
            <p className="text-sm text-neutral-300">
              Already a member?{" "}
              <Link
                href="/login"
                className="font-bold text-gold hover:underline underline-offset-4"
              >
                Sign in to your account.
              </Link>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
