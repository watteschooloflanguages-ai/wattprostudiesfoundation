import Link from "next/link";
import { Notice, PageHero } from "@/components/site-chrome";
import { getCurrentUser, getSettings } from "@/lib/auth";
import { feeLabels } from "@/lib/settings";

export const metadata = { title: "Beneficiary Membership" };

export default async function BeneficiaryPage() {
  const [user, settings] = await Promise.all([getCurrentUser(), getSettings()]);
  const fee = feeLabels(settings).beneficiary;
  return (
    <>
      <PageHero title="Beneficiary Membership" kicker="Affiliate-led enrolment" breadcrumbs={[{ label: "Join Membership", href: "/membership" }]}>
        <p>Beneficiary membership is for a learner enrolled by an approved affiliate organisation. Learners do not register themselves.</p>
      </PageHero>
      <section className="section bg-sand">
        <div className="container-page grid gap-8 lg:grid-cols-2">
          <div className="card">
            <h2 className="text-2xl">If you are a learner</h2>
            <p className="mt-4 leading-relaxed text-neutral-700">Ask your school, NGO or an approved affiliate to enrol you. When they do, you receive an email with a one-time link to choose your own password. Nobody else sets or sees your password.</p>
            <p className="mt-4 leading-relaxed text-neutral-700">After that you can sign in, read Foundation messages and request learning-platform access once your membership is active.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/affiliates" className="btn btn-outline">Affiliate Directory</Link>
              <Link href="/login" className="btn btn-outline">Member Login</Link>
            </div>
            <p className="mt-6 text-neutral-700">
              Not connected to an organisation? You can still <Link href="/application" className="link">apply for scholarship and training opportunities</Link> or join as a <Link href="/membership/bronze" className="link">Bronze member</Link>.
            </p>
          </div>
          <div className="card">
            <h2 className="text-2xl">If you represent an affiliate</h2>
            <ol className="mt-4 list-decimal space-y-2 pl-6 leading-relaxed text-neutral-800">
              <li>Your organisation must be approved and hold an active affiliate membership.</li>
              <li>Open your Affiliate-Dashboard and enter the learner&apos;s full name, email and phone.</li>
              <li>Pay the beneficiary fee of {fee} per person per year to activate the membership.</li>
              <li>The learner sets their own password from the emailed invitation.</li>
            </ol>
            <div className="mt-6 flex flex-wrap gap-3">
              {user?.affiliateId ? (
                <Link href="/dashboard/affiliate" className="btn btn-primary">Register a beneficiary</Link>
              ) : (
                <Link href="/membership/affiliate" className="btn btn-primary">Affiliate Registration</Link>
              )}
            </div>
          </div>
          <div className="lg:col-span-2">
            <Notice tone="warning">Beneficiary enrolment does not guarantee a scholarship or training place. Course availability and access terms on learning platforms are controlled by the providers.</Notice>
          </div>
        </div>
      </section>
    </>
  );
}
