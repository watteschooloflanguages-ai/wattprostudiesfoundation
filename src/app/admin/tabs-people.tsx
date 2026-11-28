import { and, desc, eq, ilike, inArray, isNotNull, or, sql } from "drizzle-orm";
import Link from "next/link";
import { ActionForm, CheckField, Field, SubmitButton } from "@/components/forms";
import { Notice, StatusBadge } from "@/components/site-chrome";
import { db } from "@/db";
import { affiliates, applications, memberships, messages, partnerships, users } from "@/db/schema";
import { adminMarkMessageRead, adminReviewAffiliate, adminReviewPartnership, adminRunReminders, adminSendMessage, adminSetMembershipStatus, adminUpdateApplication } from "@/lib/actions/admin";
import { CATEGORY_LABEL, FUNDING_LABEL, ORG_TYPES } from "@/lib/content";
import { SMS_STATUS_LABEL } from "@/lib/notify";
import { effectiveStatus, formatDate, formatDateTime, formatGhs } from "@/lib/rules";
import { affiliateInfo, overviewMetrics } from "@/lib/services";
import { smsKeyConfigured, type Settings } from "@/lib/settings";

const like = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

function SearchForm({ tab, q, label }: { tab: string; q: string; label: string }) {
  return (
    <form action="/admin" method="get" role="search" className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="tab" value={tab} />
      <label className="min-w-0 flex-1 basis-64">
        <span className="label">{label}</span>
        <input name="q" defaultValue={q} className="input" type="search" />
      </label>
      <button type="submit" className="btn-sm min-h-12">Search</button>
      {q && <Link href={`/admin?tab=${tab}`} className="btn-sm-outline min-h-12">Clear</Link>}
    </form>
  );
}

function Metric({ label, value, href, note }: { label: string; value: string | number; href?: string; note?: string }) {
  const body = (
    <>
      <p className="text-sm font-semibold text-neutral-600">{label}</p>
      <p className="mt-1 font-heading text-3xl font-bold text-charcoal">{value}</p>
      {note && <p className="mt-1 text-xs text-neutral-600">{note}</p>}
    </>
  );
  return href ? <Link href={href} className="block rounded-2xl bg-white p-5 ring-1 ring-black/10 hover:ring-2 hover:ring-plum">{body}</Link> : <div className="rounded-2xl bg-white p-5 ring-1 ring-black/10">{body}</div>;
}

export async function OverviewTab() {
  const m = await overviewMetrics();
  return (
    <>
      <div>
        <h2 className="text-2xl">Memberships</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Active Bronze" value={m.activeBronze} href="/admin?tab=members" />
          <Metric label="Active Affiliates" value={m.activeAffiliates} href="/admin?tab=affiliates" />
          <Metric label="Beneficiaries" value={m.beneficiaries} note={`${m.activeBeneficiaries} active`} />
          <Metric label="Expired / suspended" value={`${m.expired} / ${m.suspended}`} href="/admin?tab=members" />
        </div>
      </div>
      <div>
        <h2 className="text-2xl">Waiting for you</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <Metric label="Pending affiliate applications" value={m.pendingAffiliates} href="/admin?tab=affiliates" />
          <Metric label="Pending scholarship applications" value={m.pendingApplications} href="/admin?tab=applications" />
          <Metric label="Pending platform-access requests" value={m.pendingAccess} href="/admin?tab=access" />
          <Metric label="Unread member messages" value={m.unreadFromMembers} href="/admin?tab=messages" />
          <Metric label="Pending volunteer applications" value={m.pendingVolunteers} note={`${m.approvedVolunteers} approved`} href="/admin?tab=volunteers" />
        </div>
      </div>
      <div>
        <h2 className="text-2xl">Money</h2>
        <p className="mt-1 text-neutral-700">Membership revenue and donations are separate. Complimentary and sponsored memberships are never counted as revenue.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Membership payments" value={`${m.verifiedPayments} verified`} note={`${m.pendingPayments} pending`} href="/admin?tab=payments" />
          <Metric label="Verified membership revenue" value={formatGhs(m.membershipRevenuePesewas)} href="/admin?tab=payments" />
          <Metric label="Donations" value={formatGhs(m.donationTotalPesewas)} note={`${m.verifiedDonations} verified, ${m.pendingDonations} pending`} href="/admin?tab=payments" />
          <Metric label="Complimentary / sponsored (non-revenue)" value={m.nonRevenue} href="/admin?tab=complimentary" />
        </div>
      </div>
      <div className="card">
        <h2 className="text-2xl">Renewal reminders</h2>
        <p className="mt-2 max-w-3xl leading-relaxed text-neutral-700">Members are reminded in their inbox and by email (and by SMS where they consented) as their expiry date approaches, and memberships past their expiry date are marked expired. Schedule the reminder job daily (see the README), or run it now. Each reminder stage is sent only once per term.</p>
        <ActionForm action={adminRunReminders} className="mt-4" messageBelow>
          <SubmitButton className="btn-sm" pendingLabel="Running…">Run renewal reminders now</SubmitButton>
        </ActionForm>
      </div>
    </>
  );
}

export async function MembersTab({ q }: { q: string }) {
  const people = await db
    .select({ id: users.id, name: users.name, email: users.email, phone: users.phone, smsConsent: users.smsConsent, createdAt: users.createdAt, lastLoginAt: users.lastLoginAt })
    .from(users)
    .where(and(eq(users.role, "member"), q ? or(ilike(users.name, like(q)), ilike(users.email, like(q))) : undefined))
    .orderBy(desc(users.createdAt))
    .limit(50);
  const all = people.length ? await db.select().from(memberships).where(inArray(memberships.userId, people.map((p) => p.id))) : [];
  const now = new Date();
  return (
    <>
      <div className="card">
        <h2 className="text-2xl">Members</h2>
        <div className="mt-4"><SearchForm tab="members" q={q} label="Search by name or email" /></div>
      </div>
      {people.length === 0 ? (
        <p className="card">{q ? `No members match “${q}”.` : "No member accounts yet."}</p>
      ) : (
        <ul className="grid gap-4">
          {people.map((p) => {
            const mine = all.filter((m) => m.userId === p.id);
            return (
              <li key={p.id} className="card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-xl">{p.name}</h3>
                    <p className="break-all text-neutral-700">{p.email}{p.phone ? ` · ${p.phone}` : ""}</p>
                    <p className="text-sm text-neutral-600">Joined {formatDate(p.createdAt)} · Last sign-in {p.lastLoginAt ? formatDate(p.lastLoginAt) : "never"} · SMS consent: {p.smsConsent ? "yes" : "no"}</p>
                  </div>
                  <Link href={`/admin?tab=messages&to=${encodeURIComponent(p.email)}`} className="btn-sm-outline">Message</Link>
                </div>
                {mine.length === 0 ? (
                  <p className="mt-4 text-neutral-600">No membership records.</p>
                ) : (
                  <ul className="mt-4 grid gap-3">
                    {mine.map((m) => (
                      <li key={m.id} className="rounded-2xl bg-sand p-4">
                        <div className="flex flex-wrap items-center gap-3">
                          <strong>{CATEGORY_LABEL[m.category]}</strong>
                          <StatusBadge status={effectiveStatus(m, now)} />
                          <span className="text-sm text-neutral-700">{FUNDING_LABEL[m.fundingType]} · {formatDate(m.startsAt)} to {formatDate(m.expiresAt)}</span>
                        </div>
                        {m.grantReason && <p className="mt-1 text-sm text-neutral-700">Grant reason: {m.grantReason}</p>}
                        <ActionForm action={adminSetMembershipStatus} confirm={`Change the status of ${p.name}'s ${CATEGORY_LABEL[m.category]} membership? The member will be notified.`} className="mt-3 flex flex-wrap items-end gap-3" messageBelow>
                          <input type="hidden" name="membershipId" value={m.id} />
                          <label>
                            <span className="label">Change status to</span>
                            <select name="status" className="input" defaultValue={m.status === "suspended" || m.status === "cancelled" ? "active" : "suspended"}>
                              <option value="active">Active (reinstate unexpired term)</option>
                              <option value="suspended">Suspended</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          </label>
                          <SubmitButton className="btn-sm min-h-12" pendingLabel="Saving…">Change status</SubmitButton>
                        </ActionForm>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export async function MessagesTab({ to, settings }: { to: string; settings: Settings }) {
  const smsReady = settings.sms_enabled === "true" && smsKeyConfigured() && !!settings.sms_sender_id.trim();
  const [incoming, sent] = await Promise.all([
    db.select({ m: messages, name: users.name, email: users.email }).from(messages).innerJoin(users, eq(users.id, messages.userId)).where(eq(messages.direction, "to_admin")).orderBy(sql`${messages.readAt} is not null`, desc(messages.createdAt)).limit(50),
    db.select({ m: messages, name: users.name, email: users.email }).from(messages).innerJoin(users, eq(users.id, messages.userId)).where(and(eq(messages.direction, "to_member"), isNotNull(messages.senderUserId))).orderBy(desc(messages.createdAt)).limit(30),
  ]);
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
      <div className="card">
        <h2 className="text-2xl">Send a message</h2>
        <p className="mt-2 text-neutral-700">Messages are delivered to the member&apos;s on-site inbox, with an email telling them a message is waiting.</p>
        <ActionForm action={adminSendMessage} className="mt-5 grid gap-4" confirm="Send this message?" resetOnSuccess>
          <Field label="Send to" name="audience" required defaultValue="one" options={[{ value: "one", label: "One member (enter email below)" }, { value: "bronze", label: "All active Bronze members" }, { value: "affiliate", label: "All active Affiliates" }, { value: "beneficiary", label: "All active beneficiaries" }, { value: "all", label: "Everyone with an active membership" }, { value: "volunteers", label: "All approved volunteers" }]} />
          <Field label="Member email" name="email" type="email" defaultValue={to} hint="Only needed when sending to one member." />
          <Field label="Subject" name="subject" required maxLength={150} />
          <Field label="Message" name="body" required rows={6} maxLength={4000} />
          <CheckField name="alsoSms">Also send a short SMS alert, only to members who have consented to SMS.</CheckField>
          <Notice tone={smsReady ? "info" : "warning"}>{smsReady ? "SMS is configured. Delivery results are reported after sending; “accepted” means the SMS provider accepted the message, not that the handset received it." : "SMS is not configured, so no SMS will be sent even if the box is ticked. The result will say so."}</Notice>
          <div><SubmitButton className="btn-sm" pendingLabel="Sending…">Send message</SubmitButton></div>
        </ActionForm>
      </div>
      <div className="grid content-start gap-8">
        <div className="card">
          <h2 className="text-2xl">From members</h2>
          {incoming.length === 0 ? <p className="mt-3 text-neutral-700">No member messages yet.</p> : (
            <ul className="mt-4 grid gap-3">
              {incoming.map(({ m, name, email }) => (
                <li key={m.id} className={`rounded-2xl p-4 ${m.readAt ? "bg-sand" : "border-l-4 border-coral bg-blush"}`}>
                  <p className="text-xs font-bold uppercase tracking-wide text-neutral-600">{name} · {email} · {formatDateTime(m.createdAt)}</p>
                  <h3 className="mt-1 text-lg">{m.subject}</h3>
                  <p className="mt-1 whitespace-pre-line text-neutral-800">{m.body}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link href={`/admin?tab=messages&to=${encodeURIComponent(email)}`} className="btn-sm">Reply</Link>
                    {!m.readAt && (
                      <ActionForm action={adminMarkMessageRead}>
                        <input type="hidden" name="id" value={m.id} />
                        <SubmitButton className="btn-sm-outline" pendingLabel="Saving…">Mark as read</SubmitButton>
                      </ActionForm>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card">
          <h2 className="text-2xl">Recently sent</h2>
          {sent.length === 0 ? <p className="mt-3 text-neutral-700">Nothing sent yet.</p> : (
            <ul className="mt-4 grid gap-2">
              {sent.map(({ m, name }) => (
                <li key={m.id} className="rounded-xl bg-sand px-4 py-3 text-sm">
                  <strong>{m.subject}</strong> to {name} · {formatDateTime(m.createdAt)} · {m.readAt ? "read" : "unread"}
                  {m.smsStatus && <span className="block text-neutral-600">{SMS_STATUS_LABEL[m.smsStatus] ?? m.smsStatus}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export async function AffiliatesTab() {
  const rows = await db
    .select({ aff: affiliateInfo, ownerName: users.name, ownerEmail: users.email, ownerPhone: users.phone, membership: memberships })
    .from(affiliates)
    .innerJoin(users, eq(users.id, affiliates.ownerUserId))
    .leftJoin(memberships, and(eq(memberships.userId, affiliates.ownerUserId), eq(memberships.category, "affiliate")))
    .orderBy(sql`case ${affiliates.status} when 'pending' then 0 else 1 end`, desc(affiliates.createdAt))
    .limit(200);
  const now = new Date();
  if (!rows.length) return <p className="card">No affiliate applications yet.</p>;
  return (
    <ul className="grid gap-5">
      {rows.map(({ aff, ownerName, ownerEmail, ownerPhone, membership }) => (
        <li key={aff.id} className="card">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              {aff.hasLogo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/affiliate-logo/${aff.id}`} alt={`${aff.orgName} logo`} className="h-16 w-16 rounded-xl object-contain ring-1 ring-black/10" />
              )}
              <div>
                <h3 className="text-xl">{aff.orgName}</h3>
                <p className="text-neutral-700">{ORG_TYPES.find((t) => t.key === aff.orgType)?.label ?? aff.orgType}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <StatusBadge status={aff.status} label={`application ${aff.status}`} />
              <StatusBadge status={membership ? effectiveStatus(membership, now) : "none"} label={`membership ${membership ? effectiveStatus(membership, now) : "not started"}`} />
            </div>
          </div>
          <dl className="mt-5 grid gap-x-6 gap-y-3 text-[0.95rem] sm:grid-cols-2 lg:grid-cols-3">
            <div><dt className="font-semibold text-neutral-600">Registration number</dt><dd>{aff.registrationNumber}</dd></div>
            <div><dt className="font-semibold text-neutral-600">Location</dt><dd>{aff.location}</dd></div>
            <div><dt className="font-semibold text-neutral-600">Organisation phone</dt><dd>{aff.orgPhone}</dd></div>
            <div><dt className="font-semibold text-neutral-600">Website</dt><dd className="break-all">{aff.website ?? "—"}</dd></div>
            <div><dt className="font-semibold text-neutral-600">Account holder</dt><dd className="break-all">{ownerName} · {ownerEmail}{ownerPhone ? ` · ${ownerPhone}` : ""}</dd></div>
            <div><dt className="font-semibold text-neutral-600">Directory consent</dt><dd>{aff.directoryConsent ? "Yes, may be listed publicly" : "No, must not be listed"}</dd></div>
            <div><dt className="font-semibold text-neutral-600">Applied</dt><dd>{formatDate(aff.createdAt)}</dd></div>
            <div><dt className="font-semibold text-neutral-600">Membership expiry</dt><dd>{formatDate(membership?.expiresAt)}</dd></div>
            {aff.reviewNote && <div><dt className="font-semibold text-neutral-600">Review note</dt><dd>{aff.reviewNote}</dd></div>}
          </dl>
          <ActionForm action={adminReviewAffiliate} confirm={`Record this decision for ${aff.orgName}? The organisation will be notified.`} className="mt-5 grid gap-3 border-t border-neutral-200 pt-5" messageBelow>
            <input type="hidden" name="affiliateId" value={aff.id} />
            <Field label="Review note" name="note" maxLength={500} defaultValue={aff.reviewNote ?? ""} hint="Included in the message to the organisation if the application is rejected." />
            <div className="flex flex-wrap gap-3">
              {aff.status !== "approved" && <SubmitButton className="btn-sm" name="decision" value="approved" pendingLabel="Saving…">Approve</SubmitButton>}
              {aff.status !== "rejected" && <SubmitButton className="btn-sm-outline" name="decision" value="rejected" pendingLabel="Saving…">{aff.status === "approved" ? "Withdraw approval (reject)" : "Reject"}</SubmitButton>}
            </div>
          </ActionForm>
        </li>
      ))}
    </ul>
  );
}

export async function ApplicationsTab({ q }: { q: string }) {
  const rows = await db
    .select()
    .from(applications)
    .where(q ? or(ilike(applications.fullName, like(q)), ilike(applications.email, like(q)), ilike(applications.courseNames, like(q))) : undefined)
    .orderBy(sql`case ${applications.status} when 'pending' then 0 when 'reviewing' then 1 else 2 end`, desc(applications.createdAt))
    .limit(100);
  return (
    <>
      <div className="card">
        <h2 className="text-2xl">Scholarship and training applications</h2>
        <p className="mt-2 text-neutral-700">Applications do not take payment. Accepting an application here records the Foundation&apos;s decision; it does not notify the applicant or create a membership.</p>
        <div className="mt-4"><SearchForm tab="applications" q={q} label="Search by name, email or course" /></div>
      </div>
      {rows.length === 0 ? <p className="card">{q ? `No applications match “${q}”.` : "No applications yet."}</p> : (
        <ul className="grid gap-5">
          {rows.map((a) => (
            <li key={a.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-xl">#{a.id} · {a.fullName}</h3>
                  <p className="break-all text-neutral-700">{a.email} · {a.phone}</p>
                </div>
                <StatusBadge status={a.status} />
              </div>
              <dl className="mt-4 grid gap-x-6 gap-y-3 text-[0.95rem] sm:grid-cols-2">
                <div><dt className="font-semibold text-neutral-600">Course categories</dt><dd>{a.categories}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Course name(s)</dt><dd className="whitespace-pre-line">{a.courseNames}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Institution or organisation</dt><dd>{a.institution}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Status</dt><dd className="capitalize">{a.applicantStatus}{a.staffTitle ? ` · ${a.staffTitle}` : ""}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Subscription option chosen</dt><dd>{a.optionLabel}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Submitted (consent recorded)</dt><dd>{formatDateTime(a.createdAt)}</dd></div>
              </dl>
              <ActionForm action={adminUpdateApplication} className="mt-5 grid gap-4 border-t border-neutral-200 pt-5 sm:grid-cols-[14rem_1fr]" messageBelow>
                <input type="hidden" name="id" value={a.id} />
                <Field label="Review status" name="status" required defaultValue={a.status} options={[{ value: "pending", label: "Pending" }, { value: "reviewing", label: "Reviewing" }, { value: "accepted", label: "Accepted" }, { value: "rejected", label: "Rejected" }]} />
                <Field label="Private notes (administrators only)" name="adminNotes" rows={2} defaultValue={a.adminNotes ?? ""} maxLength={4000} />
                <div className="sm:col-span-2"><SubmitButton className="btn-sm" pendingLabel="Saving…">Save review</SubmitButton></div>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export async function PartnershipsTab({ q }: { q: string }) {
  const rows = await db
    .select()
    .from(partnerships)
    .where(q ? or(ilike(partnerships.organization, like(q)), ilike(partnerships.contactName, like(q)), ilike(partnerships.contactEmail, like(q)), ilike(partnerships.purpose, like(q))) : undefined)
    .orderBy(sql`case ${partnerships.status} when 'pending' then 0 when 'reviewing' then 1 else 2 end`, desc(partnerships.createdAt))
    .limit(100);
  return (
    <>
      <div className="card">
        <h2 className="text-2xl">Partnership proposals</h2>
        <p className="mt-2 text-neutral-700">Review organisation proposals and record a decision. Private notes are visible only to administrators.</p>
        <div className="mt-4"><SearchForm tab="partnerships" q={q} label="Search by organisation, contact, email or purpose" /></div>
      </div>
      {rows.length === 0 ? <p className="card">{q ? `No partnership proposals match “${q}”.` : "No partnership proposals yet."}</p> : (
        <ul className="grid gap-5">
          {rows.map((p) => (
            <li key={p.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-xl">#{p.id} · {p.organization}</h3>
                  <p className="break-all text-neutral-700">{p.contactTitle} {p.contactName} · {p.contactEmail} · {p.phone}</p>
                </div>
                <StatusBadge status={p.status} />
              </div>
              <dl className="mt-4 grid gap-x-6 gap-y-3 text-[0.95rem] sm:grid-cols-2">
                <div><dt className="font-semibold text-neutral-600">Organisation type and location</dt><dd>{p.organizationType} · {p.location}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Websites</dt><dd className="break-all">{[p.organizationWebsite, p.contactWebsite].filter(Boolean).join(" · ") || "Not given"}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Partnership purpose</dt><dd className="whitespace-pre-line">{p.purpose}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Ways to work together</dt><dd>{p.collaborationMethods}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Expected start</dt><dd>{p.startDate}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Beneficiaries</dt><dd>{p.beneficiaries} · {p.expectedBeneficiaries}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Training interests</dt><dd>{p.trainingCourses}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Expected first-year members</dt><dd>{p.expectedMembers}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Organisation contribution</dt><dd className="whitespace-pre-line">{p.contribution}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Expectations from the Foundation</dt><dd className="whitespace-pre-line">{p.expectations || "Not given"}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Proposed agreement</dt><dd>{p.agreement}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Organisation approval</dt><dd>{[p.approvedBy, p.approvedDate ? formatDate(new Date(`${p.approvedDate}T00:00:00Z`)) : null].filter(Boolean).join(" · ") || "Not given"}</dd></div>
                <div><dt className="font-semibold text-neutral-600">Submitted</dt><dd>{formatDateTime(p.createdAt)}</dd></div>
              </dl>
              <ActionForm action={adminReviewPartnership} className="mt-5 grid gap-4 border-t border-neutral-200 pt-5 sm:grid-cols-[14rem_1fr]" messageBelow>
                <input type="hidden" name="id" value={p.id} />
                <Field label="Review status" name="status" required defaultValue={p.status} options={[{ value: "pending", label: "Pending" }, { value: "reviewing", label: "Reviewing" }, { value: "accepted", label: "Accepted" }, { value: "rejected", label: "Rejected" }]} />
                <Field label="Private notes (administrators only)" name="adminNotes" rows={3} defaultValue={p.adminNotes ?? ""} maxLength={4000} />
                <div className="sm:col-span-2"><SubmitButton className="btn-sm" pendingLabel="Saving…">Save review</SubmitButton></div>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
