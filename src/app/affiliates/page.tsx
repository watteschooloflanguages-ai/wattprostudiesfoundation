import { and, asc, eq } from "drizzle-orm";
import Link from "next/link";
import { ExternalButton, PageHero } from "@/components/site-chrome";
import { db } from "@/db";
import { affiliates, memberships } from "@/db/schema";
import { getSettings } from "@/lib/auth";
import { ORG_TYPES } from "@/lib/content";
import { directoryVisible } from "@/lib/rules";
import { affiliateInfo } from "@/lib/services";

export const metadata = { title: "Affiliate Directory" };

export default async function AffiliateDirectoryPage() {
  await getSettings();
  const rows = await db
    .select({ aff: affiliateInfo, membership: memberships })
    .from(affiliates)
    .leftJoin(memberships, and(eq(memberships.userId, affiliates.ownerUserId), eq(memberships.category, "affiliate")))
    .where(and(eq(affiliates.status, "approved"), eq(affiliates.directoryConsent, true)))
    .orderBy(asc(affiliates.orgName));
  // Listed only when the organisation opted in AND is approved AND its membership is currently active.
  const listed = rows.filter((r) => directoryVisible(r.aff, r.membership));

  return (
    <>
      <PageHero title="Affiliate Directory" kicker="Partner organisations">
        <p>Approved affiliate organisations with an active membership that have chosen to be listed publicly.</p>
      </PageHero>
      <section className="section bg-sand">
        <div className="container-page">
          {listed.length === 0 ? (
            <div className="card max-w-2xl">
              <h2 className="text-2xl">No organisations are listed yet</h2>
              <p className="mt-3 leading-relaxed text-neutral-700">Organisations appear here once they are approved, hold an active affiliate membership and agree to be listed.</p>
              <Link href="/membership/affiliate" className="btn btn-primary mt-6">Affiliate Registration</Link>
            </div>
          ) : (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {listed.map(({ aff }) => (
                <li key={aff.id} className="card flex flex-col">
                  {aff.hasLogo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/affiliate-logo/${aff.id}`} alt={`${aff.orgName} logo`} className="h-20 w-auto max-w-[70%] self-start object-contain" loading="lazy" />
                  ) : (
                    <span className="grid h-20 w-20 place-items-center rounded-2xl bg-blush font-heading text-3xl font-bold text-coral-dark" aria-hidden="true">{aff.orgName.charAt(0).toUpperCase()}</span>
                  )}
                  <h2 className="mt-5 text-xl">{aff.orgName}</h2>
                  <p className="mt-1 text-neutral-700">{ORG_TYPES.find((t) => t.key === aff.orgType)?.label ?? "Organisation"}</p>
                  <p className="mt-1 flex-1 text-neutral-700">{aff.location}</p>
                  {aff.website && /^https?:\/\//i.test(aff.website) && (
                    <ExternalButton href={aff.website} className="btn-sm-outline mt-5 self-start">Visit website</ExternalButton>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-10 max-w-2xl text-neutral-700">A listing shows that an organisation is an approved affiliate member. It is not an endorsement of the organisation&apos;s other activities. Learners who want to be enrolled as beneficiaries should speak to their school, NGO or an approved affiliate.</p>
        </div>
      </section>
    </>
  );
}
