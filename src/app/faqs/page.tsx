import Link from "next/link";
import { db } from "@/db";
import { faqItems } from "@/db/schema";
import { asc } from "drizzle-orm";
import { Info } from "lucide-react";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";
import { FaqAccordion } from "@/components/FaqAccordion";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Frequently Asked Questions",
  description:
    "Answers to common questions about Nana Bene I Foundation, membership plans, donations, and scholarship applications.",
};

export default async function FaqsPage() {
  const items = await db.select().from(faqItems).orderBy(asc(faqItems.sortOrder));

  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Answers & Programme Clarity"
        title="Frequently Asked Questions"
        subtitle="Clear, transparent information on our mission, membership paths, scholarship applications, and learning platforms."
        breadcrumbLabel="FAQs"
      />

      <section className="py-14 sm:py-16 bg-surface">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="rounded-2xl bg-white border border-plum/25 p-5 text-sm text-neutral-700 flex items-start gap-3">
            <Info className="w-5 h-5 text-plum shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <strong>Editable Foundation content:</strong> Answers containing historical
              details, founder background, or funding targets are editable by
              administrators in <strong>Admin-Dashboard → Settings & FAQs</strong> and
              are flagged where Foundation confirmation is recommended prior to public
              launch.
            </p>
          </div>

          <FaqAccordion items={items} defaultOpenFirst />

          <div className="rounded-2xl bg-charcoal text-white p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-heading text-xl font-bold text-white">
                Still have questions?
              </h2>
              <p className="text-sm text-neutral-300 mt-1">
                Our team in Adenta, Ghana is ready to help with membership, affiliate
                applications, or learner enquiries.
              </p>
            </div>
            <Link
              href="/contact-us"
              className="px-5 py-3 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm shrink-0 transition-colors"
            >
              Contact Us
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
