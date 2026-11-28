import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { PageHero } from "@/components/site-chrome";
import { db } from "@/db";
import { faqs } from "@/db/schema";
import { getSettings } from "@/lib/auth";
import { renderTemplate } from "@/lib/rules";
import { feeLabels, policyText } from "@/lib/settings";

export const metadata = { title: "Frequently Asked Questions" };

export default async function FaqsPage() {
  const settings = await getSettings();
  const rows = await db.select().from(faqs).where(eq(faqs.published, true)).orderBy(asc(faqs.sortOrder), asc(faqs.id));
  const fees = feeLabels(settings);
  // Fees and the membership period are filled in from settings so FAQ answers can never drift from checkout.
  const vars = { bronze_fee: fees.bronze, affiliate_fee: fees.affiliate, beneficiary_fee: fees.beneficiary, membership_period: policyText(settings) };

  return (
    <>
      <PageHero title="Frequently Asked Questions" kicker="FAQs">
        <p>Read through the questions below, or contact us to find out more.</p>
      </PageHero>
      <section className="section bg-sand">
        <div className="container-page max-w-3xl">
          {rows.length === 0 ? (
            <p className="card">No questions have been published yet. Please contact the Foundation.</p>
          ) : (
            <div className="grid gap-3">
              {rows.map((f) => (
                <details key={f.id} className="faq">
                  <summary>{f.question}</summary>
                  <div className="whitespace-pre-line">{renderTemplate(f.answer, vars)}</div>
                </details>
              ))}
            </div>
          )}
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/membership" className="btn btn-primary">Join Membership</Link>
            <Link href="/application" className="btn btn-outline">Application</Link>
            <Link href="/contact" className="btn btn-outline">Contact Us</Link>
          </div>
        </div>
      </section>
    </>
  );
}
