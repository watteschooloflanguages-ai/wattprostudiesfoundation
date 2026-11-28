import { asc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { ActionForm, CheckField, Field, SubmitButton } from "@/components/forms";
import { Notice, PageHero, StatusBadge } from "@/components/site-chrome";
import { db } from "@/db";
import { affiliates, memberships, users } from "@/db/schema";
import { enrolBeneficiaryAction, payBeneficiaryAction, payMembershipAction, updateDirectoryConsentAction } from "@/lib/actions/member";
import { getSettings, requireMember } from "@/lib/auth";
import { ORG_TYPES } from "@/lib/content";
import { canEnrolBeneficiaries, daysUntil, directoryVisible, effectiveStatus, formatDate } from "@/lib/rules";
import { affiliateInfo, getMembership } from "@/lib/services";
import { feeLabels } from "@/lib/settings";

export const metadata = { title: "Affiliate-Dashboard" };

export default async function AffiliateDashboard({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const sp = await searchParams;
  const user = await requireMember("/dashboard/affiliate");
  const settings = await getSettings();
  const fees = feeLabels(settings);
  const now = new Date();
  // Always looked up by the signed-in owner, so one affiliate can never see another's organisation or learners.
  const [aff] = await db.select(affiliateInfo).from(affiliates).where(eq(affiliates.ownerUserId, user.id)).limit(1);

  if (!aff) {
    return (
      <>
        <PageHero title="Affiliate-Dashboard" kicker="For organisations" breadcrumbs={[{ label: "Member-Dashboard", href: "/dashboard" }]} />
        <section className="section bg-sand">
          <div className="container-page max-w-2xl">
            <div className="card">
              <h2 className="text-2xl">No organisation is linked to this account</h2>
              <p className="mt-3 leading-relaxed text-neutral-700">The Affiliate-Dashboard is for organisations that have applied for affiliate membership.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/membership/affiliate" className="btn btn-primary">Affiliate Registration</Link>
                <Link href="/dashboard" className="btn btn-outline">Member-Dashboard</Link>
              </div>
            </div>
          </div>
        </section>
      </>
    );
  }

  const membership = await getMembership(user.id, "affiliate");
  const mStatus = membership ? effectiveStatus(membership, now) : "not started";
  const gate = canEnrolBeneficiaries(aff, membership, now);
  const reminderDays = Math.max(1, Number(settings.reminder_days) || 30);
  const dueSoon = membership?.expiresAt && mStatus === "active" ? daysUntil(membership.expiresAt, now) <= reminderDays : false;
  const canPayAffiliate = aff.status === "approved" && (mStatus === "pending" || mStatus === "expired" || mStatus === "not started" || dueSoon);
  const beneficiaries = await db
    .select({ m: memberships, name: users.name, email: users.email, hasPassword: sql<boolean>`${users.passwordHash} is not null` })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.affiliateId, aff.id))
    .orderBy(asc(users.name));
  const listed = directoryVisible(aff, membership, now);

  return (
    <>
      <PageHero title={aff.orgName} kicker="Affiliate-Dashboard" breadcrumbs={[{ label: "Member-Dashboard", href: "/dashboard" }]}>
        <p>{ORG_TYPES.find((t) => t.key === aff.orgType)?.label} · {aff.location}</p>
      </PageHero>
      <section className="section bg-sand">
        <div className="container-page grid gap-8">
          {sp.notice === "submitted" && <Notice tone="success">Your application has been submitted for review. No fee is due yet. We will message you when the Foundation has made a decision.</Notice>}

          <nav aria-label="Affiliate dashboard sections" className="card">
            <p className="font-semibold text-neutral-700">Jump to</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              <li><a href="#application-status" className="btn-sm-outline">Application</a></li>
              <li><a href="#membership-status" className="btn-sm-outline">Membership</a></li>
              {gate.allowed && <li><a href="#enrol" className="btn-sm-outline">Enrol a beneficiary</a></li>}
              <li><a href="#beneficiary-list" className="btn-sm-outline">Beneficiaries</a></li>
              <li><a href="#directory-preference" className="btn-sm-outline">Directory preference</a></li>
            </ul>
          </nav>

          <div className="grid gap-5 lg:grid-cols-3">
            <div className="card scroll-mt-28" id="application-status">
              <h2 className="text-xl">Application</h2>
              <div className="mt-3"><StatusBadge status={aff.status} label={aff.status === "pending" ? "pending review" : aff.status} /></div>
              <p className="mt-3 text-sm text-neutral-700">Submitted {formatDate(aff.createdAt)}{aff.reviewedAt ? ` · Reviewed ${formatDate(aff.reviewedAt)}` : ""}</p>
              {aff.reviewNote && aff.status === "rejected" && <p className="mt-3 text-neutral-800">Note from the Foundation: {aff.reviewNote}</p>}
            </div>
            <div className="card scroll-mt-28" id="membership-status">
              <h2 className="text-xl">Affiliate membership</h2>
              <div className="mt-3"><StatusBadge status={mStatus} /></div>
              <p className="mt-3 text-sm text-neutral-700">Expires: {formatDate(membership?.expiresAt)}</p>
              {canPayAffiliate && (
                <ActionForm action={payMembershipAction} className="mt-4" messageBelow>
                  <input type="hidden" name="category" value="affiliate" />
                  <SubmitButton className="btn-sm" pendingLabel="Opening secure payment…">{mStatus === "active" || mStatus === "expired" ? "Renew for" : "Pay"} {fees.affiliate}</SubmitButton>
                </ActionForm>
              )}
            </div>
            <div className="card scroll-mt-28" id="beneficiary-count">
              <h2 className="text-xl">Beneficiaries</h2>
              <p className="mt-3 font-heading text-4xl font-bold text-plum">{beneficiaries.length}</p>
              <p className="text-sm text-neutral-700">{beneficiaries.filter((b) => effectiveStatus(b.m, now) === "active").length} with an active membership</p>
              <Link href="/dashboard" className="link mt-4 inline-block">Member-Dashboard</Link>
            </div>
          </div>

          {!gate.allowed && <Notice tone="warning"><strong>Beneficiary enrolment is not available yet.</strong> {gate.reason}</Notice>}

          <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
            <div className="grid content-start gap-8">
              {gate.allowed && (
                <div className="card" id="enrol">
                  <h2 className="text-2xl">Register a beneficiary</h2>
                  <p className="mt-2 leading-relaxed text-neutral-700">The learner receives an email with a one-time link to choose their own password. You never set or see it. The beneficiary fee is {fees.beneficiary} per person per year.</p>
                  <ActionForm action={enrolBeneficiaryAction} className="mt-5 grid gap-4" resetOnSuccess>
                    <Field label="Beneficiary's full name" name="name" required maxLength={120} />
                    <Field label="Beneficiary's email" name="email" type="email" required hint="Each learner needs their own email address." />
                    <Field label="Beneficiary's phone" name="phone" type="tel" required inputMode="tel" />
                    <CheckField name="eligible" required>This learner is eligible, and they (or their parent or guardian) have agreed to be enrolled and to receive an account invitation. <span className="text-coral-dark" aria-hidden="true">*</span></CheckField>
                    <div><SubmitButton className="btn-sm" pendingLabel="Enrolling…">Enrol beneficiary</SubmitButton></div>
                  </ActionForm>
                </div>
              )}

              <div className="card scroll-mt-28" id="directory-preference">
                <h2 className="text-2xl">Public directory</h2>
                <p className="mt-2 leading-relaxed text-neutral-700">
                  {listed ? "Your organisation is currently listed in the public Affiliate Directory." : "Your organisation is not listed in the public Affiliate Directory."} A listing appears only while you have opted in, your application is approved and your affiliate membership is active.
                </p>
                <ActionForm action={updateDirectoryConsentAction} className="mt-4 grid gap-4">
                  <CheckField name="directoryConsent" defaultChecked={aff.directoryConsent}>We agree to our organisation&apos;s name, type, location, website and logo being listed publicly.</CheckField>
                  <div><SubmitButton className="btn-sm" pendingLabel="Saving…">Save directory preference</SubmitButton></div>
                </ActionForm>
                {listed && <Link href="/affiliates" className="link mt-4 inline-block">View the Affiliate Directory</Link>}
              </div>
            </div>

            <div className="card scroll-mt-28" id="beneficiary-list">
              <h2 className="text-2xl">Beneficiary list</h2>
              {beneficiaries.length === 0 ? (
                <p className="mt-4 text-neutral-700">{gate.allowed ? "No beneficiaries enrolled yet. Use the form to register your first learner." : "No beneficiaries enrolled. Enrolment opens once your organisation is approved and your affiliate membership is active."}</p>
              ) : (
                <div className="mt-5 overflow-x-auto">
                  <table className="rtable">
                    <thead>
                      <tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Status</th><th scope="col">Expiry</th><th scope="col">Action</th></tr>
                    </thead>
                    <tbody>
                      {beneficiaries.map((b) => {
                        const status = effectiveStatus(b.m, now);
                        const soon = status === "active" && b.m.expiresAt ? daysUntil(b.m.expiresAt, now) <= reminderDays : false;
                        const payable = gate.allowed && (status === "pending" || status === "expired" || soon);
                        return (
                          <tr key={b.m.id}>
                            <td data-label="Name">{b.name}{!b.hasPassword && <span className="block text-xs text-neutral-600">Invitation not yet accepted</span>}</td>
                            <td data-label="Email" className="break-all">{b.email}</td>
                            <td data-label="Status"><StatusBadge status={status} label={status === "pending" ? "awaiting fee" : status} /></td>
                            <td data-label="Expiry">{formatDate(b.m.expiresAt)}</td>
                            <td data-label="Action" className="cell-block">
                              {payable ? (
                                <ActionForm action={payBeneficiaryAction} messageBelow>
                                  <input type="hidden" name="membershipId" value={b.m.id} />
                                  <SubmitButton className="btn-sm" pendingLabel="Opening…">{status === "pending" ? "Pay" : "Renew"} {fees.beneficiary}</SubmitButton>
                                </ActionForm>
                              ) : (
                                <span className="text-neutral-600">{status === "active" ? "No action needed" : "—"}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
