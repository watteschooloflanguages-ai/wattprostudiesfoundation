import Link from "next/link";
import {
  CheckCircle2,
  Compass,
  HandCoins,
  Heart,
  Lightbulb,
  Users,
} from "lucide-react";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";

export const metadata = {
  title: "About Us",
  description:
    "Learn about Nana Bene I Foundation’s purpose, mission, and values in widening access to inclusive IT education in Ghana.",
};

const TECH_FIELDS = [
  "Cybersecurity",
  "Infrastructure and Cloud",
  "Artificial Intelligence",
  "Data Analytics",
  "Software Development",
];

const MISSION_POINTS = [
  "Reduce barriers to education and practical training.",
  "Promote diversity and inclusion in technology.",
  "Foster skills relevant to technology-related careers.",
  "Support mentorship and career development.",
];

const VALUES = [
  {
    title: "Empowerment and inclusion",
    description:
      "Create pathways for underrepresented groups to participate in technology and pursue careers.",
    icon: Users,
    accent: "bg-coral/10 text-coral",
  },
  {
    title: "Financial support",
    description: "Reduce financial barriers for motivated learners.",
    icon: HandCoins,
    accent: "bg-gold/25 text-charcoal",
  },
  {
    title: "Skill development",
    description: "Encourage mentorship, networking, and practical learning.",
    icon: Lightbulb,
    accent: "bg-plum/12 text-plum",
  },
  {
    title: "Future focus",
    description:
      "Prepare future IT leaders to contribute to innovation and national development.",
    icon: Compass,
    accent: "bg-charcoal/10 text-charcoal",
  },
];

export default function AboutUsPage() {
  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Nana Bene I Foundation"
        title="About Us"
        subtitle="Opening pathways to digital learning, technology skills, and opportunity for girls, young people, persons with disabilities, and underserved learners in Ghana."
      />

      {/* Purpose Section — Uses supplied about-logo.svg on clean white card */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-neutral-200 bg-white p-8 sm:p-10 shadow-sm flex items-center justify-center">
                <img
                  src="/assets/images/about-logo.svg"
                  alt="The Nana Bene I IT Foundation Scholarship Program — Get Trained, Get Certified!"
                  className="w-full max-w-sm h-auto object-contain"
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs font-bold uppercase tracking-widest text-coral">
                Our purpose
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-charcoal leading-tight">
                Opening pathways to technology education
              </h2>
              <p className="text-base text-neutral-700 leading-relaxed">
                Nana Bene I Foundation works to reduce education barriers for underserved
                learners in Ghana — especially girls, young people, and persons with
                disabilities — with a dedicated focus on technology and related fields
                where practical digital skills can unlock pathways to employment and
                long-term opportunity.
              </p>
              <p className="text-base text-neutral-700 leading-relaxed">
                Our educational focus highlights high-demand technology disciplines:
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                {TECH_FIELDS.map((field) => (
                  <span
                    key={field}
                    className="inline-flex items-center gap-1.5 rounded-full bg-surface border border-neutral-200 px-4 py-2 text-sm font-semibold text-charcoal"
                  >
                    <span className="w-2 h-2 rounded-full bg-coral" aria-hidden="true" />
                    <span>{field}</span>
                  </span>
                ))}
              </div>

              <div className="pt-4 flex flex-wrap items-center gap-4">
                <Link
                  href="/donate"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm sm:text-base shadow-sm transition-colors"
                >
                  <Heart className="w-4 h-4" aria-hidden="true" />
                  <span>Support a student</span>
                </Link>
                <Link
                  href="/application"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-neutral-300 hover:border-coral text-charcoal hover:text-coral font-semibold text-sm sm:text-base transition-colors"
                >
                  Apply for training
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mission Section — Uses learners.jpeg next to mission copy */}
      <section className="py-16 sm:py-20 bg-surface border-y border-neutral-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 space-y-5 order-2 lg:order-1">
              <p className="text-xs font-bold uppercase tracking-widest text-plum">
                Our mission
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-charcoal leading-tight">
                The Nana Bene I IT Foundation Scholarship Programme aims to:
              </h2>
              <p className="text-base text-neutral-700 leading-relaxed">
                Our mission is to reduce financial barriers, promote inclusion, and
                support emerging technology talent across Ghana through structured
                learning, mentorship, and career development.
              </p>

              <ul className="space-y-3.5 pt-2">
                {MISSION_POINTS.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-3 rounded-xl bg-white border border-neutral-200/90 p-4 shadow-2xs"
                  >
                    <CheckCircle2
                      className="w-5 h-5 text-coral shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span className="text-sm sm:text-base font-medium text-charcoal">
                      {point}
                    </span>
                  </li>
                ))}
              </ul>

              <p className="text-xs text-neutral-600 pt-1">
                Please note: Membership, scholarship applications, and learning-platform
                access are managed as separate processes. Submitting an application or
                holding membership does not guarantee a scholarship or training place.
              </p>
            </div>

            <div className="lg:col-span-6 order-1 lg:order-2">
              <div className="rounded-3xl overflow-hidden border border-neutral-200 bg-white shadow-md">
                <img
                  src="/assets/images/learners.jpeg"
                  alt="A young learner in a Nana Bene I IT Foundation shirt using a laptop in a classroom"
                  className="w-full h-auto object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Values Section */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-coral mb-2">
              What guides our work
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-charcoal">
              Our Core Values
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {VALUES.map((val) => {
              const Icon = val.icon;
              return (
                <div
                  key={val.title}
                  className="rounded-2xl border border-neutral-200 bg-surface-warm p-6 shadow-xs flex flex-col gap-4"
                >
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center ${val.accent}`}
                  >
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h3 className="font-heading text-xl font-bold text-charcoal">
                    {val.title}
                  </h3>
                  <p className="text-sm text-neutral-700 leading-relaxed">
                    {val.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="py-16 bg-charcoal text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
          <p className="text-xs font-bold uppercase tracking-widest text-gold">
            Help create opportunity
          </p>
          <h2 className="font-heading text-3xl sm:text-4xl font-bold text-white">
            Support a student
          </h2>
          <p className="text-base sm:text-lg text-neutral-200 max-w-2xl mx-auto">
            Your support helps expand access to learning and technology skills.
          </p>
          <div className="pt-3 flex flex-wrap justify-center gap-4">
            <Link
              href="/donate"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-base shadow-lg transition-colors"
            >
              <Heart className="w-4 h-4" aria-hidden="true" />
              <span>Donate Now</span>
            </Link>
            <Link
              href="/join-membership"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/30 hover:bg-white/10 text-white font-semibold text-base transition-colors"
            >
              Join Membership
            </Link>
          </div>
          <p className="font-accent text-2xl text-gold pt-2">
            Learning today. Building tomorrow.
          </p>
        </div>
      </section>
    </div>
  );
}
