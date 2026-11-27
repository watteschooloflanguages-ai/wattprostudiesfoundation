import Link from "next/link";
import { ArrowRight, GraduationCap, HandHeart, Laptop, Users } from "lucide-react";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";

export const metadata = {
  title: "Our Volunteers",
  description:
    "Support Nana Bene I Foundation as a volunteer mentor, trainer, or community accessibility advocate in Ghana.",
};

const VOLUNTEER_AREAS = [
  {
    title: "IT Mentors & Career Guides",
    description:
      "Share practical experience in cybersecurity, cloud infrastructure, data analytics, software development, or AI to encourage learners as they prepare for modern tech work.",
    icon: Laptop,
  },
  {
    title: "Accessibility & Inclusion Advocates",
    description:
      "Help ensure digital learning sessions, community hubs, and outreach materials welcome girls and persons with disabilities respectfully and effectively.",
    icon: HandHeart,
  },
  {
    title: "Community & Hub Coordinators",
    description:
      "Collaborate with schools, local Ghanaian NGOs, and district-registered CBOs to share accurate information about Foundation programmes and affiliate pathways.",
    icon: Users,
  },
  {
    title: "Study Group Facilitators",
    description:
      "Encourage enrolled learners to stay consistent with their online courses and build confidence through peer encouragement.",
    icon: GraduationCap,
  },
];

export default function OurVolunteersPage() {
  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Community & Mentorship"
        title="Our Volunteers"
        subtitle="Mentors, educators, and community advocates helping make technology education more inclusive and accessible in Ghana."
        breadcrumbLabel="Our Volunteers"
      />

      <section className="py-14 sm:py-16 bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-3xl space-y-3">
            <h2 className="font-heading text-3xl font-bold text-charcoal">
              Volunteer to mentor and encourage learners
            </h2>
            <p className="text-base text-neutral-700 leading-relaxed">
              Nana Bene I Foundation welcomes expressions of interest from Ghanaian and
              diaspora professionals, educators, and community volunteers who share our
              commitment to inclusive technology education.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {VOLUNTEER_AREAS.map((area) => {
              const Icon = area.icon;
              return (
                <div
                  key={area.title}
                  className="rounded-2xl bg-white border border-neutral-200 p-6 shadow-xs space-y-3"
                >
                  <div className="w-11 h-11 rounded-xl bg-coral/10 text-coral flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-heading text-xl font-bold text-charcoal">
                    {area.title}
                  </h3>
                  <p className="text-sm text-neutral-600 leading-relaxed">
                    {area.description}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="rounded-3xl bg-charcoal text-white p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-2xl">
              <h3 className="font-heading text-2xl font-bold text-white">
                Interested in volunteering?
              </h3>
              <p className="text-sm text-neutral-300">
                Reach out through our Contact Us page and select your area of interest.
                Our Foundation coordinator will follow up with current opportunities.
              </p>
            </div>
            <Link
              href="/contact-us"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm shrink-0 transition-colors"
            >
              <span>Express Interest</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
