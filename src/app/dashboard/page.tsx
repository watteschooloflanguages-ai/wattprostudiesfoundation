import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { ActionForm, CheckField, Field, SubmitButton } from "@/components/forms";
import { ExternalButton, Notice, PageHero, StatusBadge } from "@/components/site-chrome";
import { db } from "@/db";
import { memberships, messages, payments, platformAccess, users, volunteers } from "@/db/schema";
import { markReadAction, messageAdminAction, payMembershipAction, requestAccessAction, updateSmsPreferenceAction } from "@/lib/actions/member";
import { withdrawVolunteerAction } from "@/lib/actions/volunteer";
import { getSettings, requireMember } from "@/lib/auth";
import { CATEGORY_LABEL, FUNDING_LABEL } from "@/lib/content";
import { SMS_STATUS_LABEL } from "@/lib/notify";
import { ACCESS_STATUS_HELP, PLATFORMS, VOLUNTEER_STATUS_HELP, canOpenPlatform, computePeriod, daysUntil, effectiveStatus, formatDate, formatDateTime, formatGhs, isActive, type RenewalPolicy } from "@/lib/rules";
import { feeLabels } from "@/lib/settings";

export const metadata = { title: "Member-Dashboard" };

const ORDER = { bronze: 0, affiliate: 1, beneficiary: 2 };

export default async function MemberDashboard({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const sp = await searchParams;
  const user = await requireMember("/dashboard");
  const settings = await getSettings();
  const now = new Date();
  const reminderDays = Math.max(1, Number(settings.reminder_days) || 30);
  const fees = feeLabels(settings);

  const [mine, pays, thread, access] = await Promise.all([
    db.select().from(memberships).where(eq(memberships.userId, user.id)),
    db
      .select({ p: payments, forName: users.name })
      .from(payments)
      .innerJoin(memberships, eq(memberships.id, payments.membershipId))
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(eq(payments.payerUserId, user.id))
      .orderBy(desc(payments.createdAt))
      .limit(50),
    db.select().from(messages).where(eq(messages.userId, user.id)).orderBy(desc(messages.createdAt)).limit(50),
    db.select().from(platformAccess).where(eq(platformAccess.userId, user.id)),
  ]);
  mine.sort((a, b) => ORDER[a.category] - ORDER[b.category]);
  const [volunteer] = await db.select().from(volunteers).where(eq(volunteers.userId, user.id)).limit(1);
  const hasActive = mine.some((m) => isActive(m, now));
  const unread = thread.filter((m) => m.direction === "to_member" && !m.readAt).length;

  return (
    <>
      <PageHero title={`Welcome, ${user.name}`} kicker="Member-Dashboard">
        <p>Your membership, payments, messages, learning-platform access and volunteering in one place.</p>
      </PageHero>
      <section className="section bg-sand">
        <div className="container-page grid gap-8">
          {sp.notice === "volunteer-submitted" && <Notice tone="success">Thank you. Your volunteer application has been sent to the Foundation for review. You can follow it below, and we will message you here.</Notice>}
          {sp.notice === "forbidden" && <Notice tone="warning">That page is for administrators only. You have been returned to your Member-Dashboard.</Notice>}
          {user.affiliateId && (
            <Notice>
              This account manages an affiliate organisation. <Link href="/dashboard/affiliate" className="link">Open the Affiliate-Dashboard</Link> to see its application status and beneficiaries.
            </Notice>
          )}

          <nav aria-label="Member dashboard sections" className="card">
            <p className="font-semibold text-neutral-700">Jump to</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              <li><a href="#memberships" className="btn-sm-outline">Memberships</a></li>
              {volunteer && <li><a href="#volunteering" className="btn-sm-outline">Volunteering</a></li>}
              <li><a href="#learning-access" className="btn-sm-outline">Learning access</a></li>
              <li><a href="#inbox" className="btn-sm-outline">Messages ({unread} unread)</a></li>
              <li><a href="#payment-history" className="btn-sm-outline">Payment history</a></li>
            </ul>
          </nav>

          {/* Membership summary */}
          <div id="memberships" className="grid scroll-mt-28 gap-5 lg:grid-cols-2" aria-label="Membership summary">
            {mine.length === 0 && (
              <div className="card">
                <h2 className="text-2xl">{volunteer ? "Membership (optional)" : "You do not have a membership yet"}</h2>
                {volunteer && <p className="mt-3 leading-relaxed text-neutral-700">You do not need a membership to volunteer. Membership is a separate way to support the Foundation.</p>}
                {user.affiliateId ? (
                  <p className="mt-3 leading-relaxed text-neutral-700">Your affiliate membership can be activated once the Foundation approves your organisation. You will get a message here when that happens.</p>
                ) : (
                  <>
                    <p className="mt-3 leading-relaxed text-neutral-700">Join as a Bronze member for {fees.bronze} per year. Membership does not guarantee a scholarship or training place.</p>
                    <ActionForm action={payMembershipAction} className="mt-5">
                      <input type="hidden" name="category" value="bronze" />
                      <SubmitButton pendingLabel="Opening secure payment…">Pay {fees.bronze}</SubmitButton>
                    </ActionForm>
                  </>
                )}
              </div>
            )}
            {mine.map((m) => {
              const status = effectiveStatus(m, now);
              const daysLeft = m.expiresAt ? daysUntil(m.expiresAt, now) : null;
              const dueSoon = status === "active" && daysLeft !== null && daysLeft <= reminderDays;
              const selfPaid = m.category !== "beneficiary";
              const canPay = selfPaid && (status === "pending" || status === "expired" || dueSoon);
              const preview = computePeriod({ policy: settings.renewal_policy as RenewalPolicy, commencement: settings.commencement_date, now, currentExpiry: status === "active" ? m.expiresAt : null });
              return (
                <div key={m.id} className="card">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-2xl">{CATEGORY_LABEL[m.category]} membership</h2>
                    <StatusBadge status={status} />
                  </div>
                  <dl className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                    <div><dt className="text-sm font-semibold text-neutral-600">Category</dt><dd>{CATEGORY_LABEL[m.category]}</dd></div>
                    <div><dt className="text-sm font-semibold text-neutral-600">Funding type</dt><dd>{status === "pending" && selfPaid ? "Awaiting payment" : FUNDING_LABEL[m.fundingType]}</dd></div>
                    <div><dt className="text-sm font-semibold text-neutral-600">Start date</dt><dd>{formatDate(m.startsAt)}</dd></div>
                    <div><dt className="text-sm font-semibold text-neutral-600">Expiry date</dt><dd>{formatDate(m.expiresAt)}</dd></div>
                  </dl>
                  {dueSoon && (
                    <div className="mt-5">
                      <Notice tone="warning">
                        <strong>Renewal reminder:</strong> this membership expires in {daysLeft} day{daysLeft === 1 ? "" : "s"}, on {formatDate(m.expiresAt)}.{" "}
                        {selfPaid ? "Renew now to keep your membership and learning access without a break." : "Your enrolling organisation manages renewal; please speak to them."}
                      </Notice>
                    </div>
                  )}
                  {status === "expired" && <div className="mt-5"><Notice tone="warning">This membership has expired. {selfPaid ? "Renew to become active again." : "Please ask your enrolling organisation to renew it."}</Notice></div>}
                  {status === "pending" && !selfPaid && <p className="mt-5 text-neutral-700">Your enrolling organisation has not yet paid your beneficiary fee. Your membership becomes active once it is paid.</p>}
                  {(status === "suspended" || status === "cancelled") && <p className="mt-5 text-neutral-700">This membership is {status}. Message the Foundation below if you have questions.</p>}
                  {canPay && (
                    <ActionForm action={payMembershipAction} className="mt-5">
                      <input type="hidden" name="category" value={m.category} />
                      <SubmitButton pendingLabel="Opening secure payment…">{status === "pending" ? "Pay" : "Renew for"} {fees[m.category]}</SubmitButton>
                      <p className="hint">Paying today covers membership until {formatDate(preview.expiresAt)}. Payment is handled securely by Paystack.</p>
                    </ActionForm>
                  )}
                </div>
              );
            })}
          </div>

          {/* Volunteering: separate from membership, never involves a payment */}
          {volunteer && (
            <div className="card scroll-mt-28" id="volunteering">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl">Volunteering</h2>
                <StatusBadge status={volunteer.status} />
              </div>
              <p className="mt-3 max-w-3xl leading-relaxed text-neutral-800">{VOLUNTEER_STATUS_HELP[volunteer.status]}</p>
              <dl className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
                <div><dt className="text-sm font-semibold text-neutral-600">Preferred assignment</dt><dd>{volunteer.areas}</dd></div>
                <div><dt className="text-sm font-semibold text-neutral-600">Area of service</dt><dd>{[volunteer.serviceAreas, volunteer.preferredRegion].filter(Boolean).join(" · ") || "—"}</dd></div>
                <div><dt className="text-sm font-semibold text-neutral-600">Availability</dt><dd>{volunteer.availability}</dd></div>
                <div><dt className="text-sm font-semibold text-neutral-600">Applied</dt><dd>{formatDate(volunteer.createdAt)}</dd></div>
              </dl>
              <p className="mt-4 text-sm text-neutral-600">Submitting an application does not automatically guarantee appointment. Volunteering is separate from membership and from scholarship applications.</p>
              <div className="mt-5 flex flex-wrap items-start gap-3">
                <a href="#support" className="btn-sm-outline">Message the Foundation</a>
                {volunteer.status === "inactive" ? (
                  <Link href="/volunteer#register" className="btn-sm">Apply again</Link>
                ) : (
                  volunteer.status !== "declined" && (
                    <ActionForm action={withdrawVolunteerAction} confirm="Withdraw your volunteer application? You can apply again later." messageBelow>
                      <SubmitButton className="btn-sm-outline" pendingLabel="Saving…">Withdraw my application</SubmitButton>
                    </ActionForm>
                  )
                )}
              </div>
            </div>
          )}

          {/* Learning platforms: one independent status per platform */}
          <div className="card scroll-mt-28" id="learning-access">
            <h2 className="text-2xl">Library and learning-platform access</h2>
            <p className="mt-2 max-w-3xl leading-relaxed text-neutral-700">Each platform is requested, reviewed and approved separately. Approval for one platform does not give access to another. The platforms are run by independent providers, who control course availability and access terms.</p>
            <ul className="mt-6 grid gap-5 lg:grid-cols-2">
              {PLATFORMS.map((p) => {
                const row = access.find((a) => a.platform === p.key);
                const url = settings[p.urlSetting];
                return (
                  <li key={p.key} className="rounded-2xl bg-sand p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-xl">{p.name}</h3>
                      <StatusBadge status={row?.status ?? "not requested"} />
                    </div>
                    {row ? (
                      <>
                        <p className="mt-3 leading-relaxed text-neutral-800">{ACCESS_STATUS_HELP[row.status]}</p>
                        <p className="mt-2 text-sm text-neutral-600">
                          Requested {formatDate(row.requestedAt)}
                          {row.providerAccountRef && row.status === "confirmed" ? ` · Your account on ${p.name}: ${row.providerAccountRef}` : ""}
                        </p>
                      </>
                    ) : (
                      <p className="mt-3 leading-relaxed text-neutral-800">You have not requested access to {p.name}.</p>
                    )}
                    {canOpenPlatform(row) && (
                      <ExternalButton href={url} className="btn btn-primary mt-4">Open {p.name}</ExternalButton>
                    )}
                    {(!row || row.status === "rejected") &&
                      (hasActive ? (
                        <ActionForm action={requestAccessAction} className="mt-4 grid gap-3" messageBelow>
                          <input type="hidden" name="platform" value={p.key} />
                          <Field label={`Note for the Foundation about ${p.name}`} name="note" maxLength={500} hint="For example, the courses you are interested in." />
                          <div><SubmitButton className="btn-sm" pendingLabel="Sending request…">Request {p.name} access</SubmitButton></div>
                        </ActionForm>
                      ) : (
                        <p className="mt-3 text-sm text-neutral-600">An active membership is needed before you can request access.</p>
                      ))}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Inbox */}
          <div id="inbox" className="grid scroll-mt-28 gap-8 lg:grid-cols-[1.3fr_1fr]">
            <div className="card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl">Foundation inbox</h2>
                <span className="rounded-full bg-blush px-3 py-1 text-sm font-bold text-coral-dark">{unread} unread</span>
              </div>
              {thread.length === 0 ? (
                <p className="mt-4 text-neutral-700">No messages yet. Payment confirmations, renewal reminders and Foundation updates will appear here.</p>
              ) : (
                <ul className="mt-5 grid gap-3">
                  {thread.map((m) => {
                    const mineMsg = m.direction === "to_admin";
                    const isUnread = !mineMsg && !m.readAt;
                    return (
                      <li key={m.id} className={`rounded-2xl p-4 ${mineMsg ? "ml-6 bg-[#f6eef8]" : isUnread ? "border-l-4 border-coral bg-blush" : "bg-sand"}`}>
                        <p className="text-xs font-bold uppercase tracking-wide text-neutral-600">
                          {mineMsg ? "You wrote" : "From the Foundation"} · {formatDateTime(m.createdAt)} {isUnread && <span className="text-coral-dark">· Unread</span>}
                        </p>
                        <h3 className="mt-1 text-lg">{m.subject}</h3>
                        <p className="mt-1 whitespace-pre-line leading-relaxed text-neutral-800">{m.body}</p>
                        {m.smsStatus && !mineMsg && <p className="mt-2 text-xs text-neutral-600">{SMS_STATUS_LABEL[m.smsStatus] ?? m.smsStatus}</p>}
                        {mineMsg && <p className="mt-2 text-xs text-neutral-600">{m.readAt ? "Read by the Foundation team" : "Not yet read by the Foundation team"}</p>}
                        {isUnread && (
                          <ActionForm action={markReadAction} className="mt-3">
                            <input type="hidden" name="id" value={m.id} />
                            <SubmitButton className="btn-sm-outline" pendingLabel="Saving…">Mark as read</SubmitButton>
                          </ActionForm>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="grid content-start gap-8">
              <div className="card" id="support">
                <h2 className="text-2xl">Message the Foundation</h2>
                <p className="mt-2 text-neutral-700">Contact support about your membership, payments or learning access. Replies arrive in your inbox.</p>
                <ActionForm action={messageAdminAction} className="mt-5 grid gap-4" resetOnSuccess>
                  <Field label="Subject" name="subject" required maxLength={150} />
                  <Field label="Message" name="body" required rows={5} maxLength={4000} />
                  <div><SubmitButton className="btn-sm" pendingLabel="Sending…">Send message</SubmitButton></div>
                </ActionForm>
              </div>

              <div className="card">
                <h2 className="text-2xl">SMS copies</h2>
                <ActionForm action={updateSmsPreferenceAction} className="mt-4 grid gap-4">
                  <Field label="Mobile number" name="phone" type="tel" inputMode="tel" defaultValue={user.phone ?? ""} autoComplete="tel" />
                  <CheckField name="smsConsent" defaultChecked={user.smsConsent}>
                    I consent to receiving SMS copies of Foundation messages, payment confirmations and renewal reminders on this number. This is optional. Messages always arrive in my inbox here, and I can untick this box at any time to stop SMS.
                  </CheckField>
                  <div><SubmitButton className="btn-sm" pendingLabel="Saving…">Save SMS preference</SubmitButton></div>
                </ActionForm>
              </div>
            </div>
          </div>

          {/* Payment history */}
          <div className="card scroll-mt-28" id="payment-history">
            <h2 className="text-2xl">Payment history</h2>
            {pays.length === 0 ? (
              <p className="mt-4 text-neutral-700">No payments yet. Membership fee payments appear here once you start one.</p>
            ) : (
              <div className="mt-5 overflow-x-auto">
                <table className="rtable">
                  <thead>
                    <tr><th scope="col">Date</th><th scope="col">Membership category</th><th scope="col">Reference</th><th scope="col">Amount</th><th scope="col">Status</th></tr>
                  </thead>
                  <tbody>
                    {pays.map(({ p, forName }) => (
                      <tr key={p.id}>
                        <td data-label="Date">{formatDate(p.createdAt)}</td>
                        <td data-label="Category">{CATEGORY_LABEL[p.category]}{p.category === "beneficiary" ? ` (${forName})` : ""}</td>
                        <td data-label="Reference"><Link href={`/payment/${p.reference}`} className="link break-all font-mono text-xs">{p.reference}</Link></td>
                        <td data-label="Amount">{formatGhs(p.amountPesewas)}</td>
                        <td data-label="Status"><StatusBadge status={p.status} label={p.status === "success" ? "verified" : p.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
