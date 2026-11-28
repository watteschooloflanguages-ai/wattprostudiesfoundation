import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { ActionForm, CheckField, Field, SubmitButton } from "@/components/forms";
import { Notice, StatusBadge } from "@/components/site-chrome";
import { db } from "@/db";
import { applicationOptions, auditLog, donations, faqs, memberships, outbox, payments, platformAccess, users } from "@/db/schema";
import { adminDecideAccess, adminGrantComplimentary, adminSaveFaq, adminSaveOption, adminSaveSettings } from "@/lib/actions/admin";
import { getBaseUrl } from "@/lib/auth";
import { CATEGORY_LABEL, FUNDING_LABEL } from "@/lib/content";
import { ACCESS_STATUSES, PLATFORMS, effectiveStatus, formatDate, formatDateTime, formatGhs, summariseMoney } from "@/lib/rules";
import { emailConfigured, isDemoMode, paystackConfigured, smsKeyConfigured, type Settings } from "@/lib/settings";

export async function AccessTab() {
  const rows = await db
    .select({ a: platformAccess, name: users.name, email: users.email, phone: users.phone })
    .from(platformAccess)
    .innerJoin(users, eq(users.id, platformAccess.userId))
    .orderBy(sql`case ${platformAccess.status} when 'pending' then 0 when 'approved' then 1 when 'submitted' then 2 else 3 end`, desc(platformAccess.requestedAt))
    .limit(200);
  return (
    <>
      <div className="card">
        <h2 className="text-2xl">Learning-platform access</h2>
        <p className="mt-2 max-w-3xl leading-relaxed text-neutral-700">Every row is one member on one platform. A decision here changes that platform only; it never grants or removes access to any other platform. Mark an account <strong>confirmed</strong> only after the provider has told you the account exists.</p>
        <ol className="mt-4 list-decimal space-y-1 pl-6 text-[0.95rem] text-neutral-800">
          <li><strong>Pending</strong>: the member has asked. <strong>Approved</strong>: the Foundation agrees the member is eligible.</li>
          <li><strong>Submitted</strong>: the member&apos;s details have been sent to the provider (use the export).</li>
          <li><strong>Confirmed</strong>: the provider has confirmed the account. Only now does the member see an “Open” button for that provider.</li>
        </ol>
        <div className="mt-5 flex flex-wrap gap-3">
          {PLATFORMS.map((p) => (
            <a key={p.key} href={`/api/admin/export?platform=${p.key}`} className="btn-sm-outline">Export approved {p.name} records (CSV)</a>
          ))}
        </div>
      </div>
      {rows.length === 0 ? <p className="card">No access requests yet.</p> : (
        <ul className="grid gap-5 lg:grid-cols-2">
          {rows.map(({ a, name, email, phone }) => {
            const platform = PLATFORMS.find((p) => p.key === a.platform);
            return (
              <li key={a.id} className="card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="kicker">{platform?.name ?? a.platform}</p>
                    <h3 className="mt-1 text-xl">{name}</h3>
                    <p className="break-all text-neutral-700">{email}{phone ? ` · ${phone}` : ""}</p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
                <p className="mt-3 text-sm text-neutral-600">Requested {formatDate(a.requestedAt)}{a.decidedAt ? ` · Last decision ${formatDate(a.decidedAt)}` : ""}{a.providerConfirmedAt ? ` · Provider confirmed ${formatDate(a.providerConfirmedAt)}` : ""}</p>
                {a.memberNote && <p className="mt-2 rounded-xl bg-sand p-3 text-[0.95rem]">Member&apos;s note: {a.memberNote}</p>}
                <ActionForm action={adminDecideAccess} confirm={`Save this decision for ${name} on ${platform?.name ?? a.platform}? It applies to this platform only.`} className="mt-4 grid gap-4 border-t border-neutral-200 pt-4" messageBelow>
                  <input type="hidden" name="accessId" value={a.id} />
                  <Field label={`Status for ${platform?.name ?? a.platform}`} name="status" required defaultValue={a.status} options={ACCESS_STATUSES.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))} />
                  <Field label="Provider account reference" name="providerAccountRef" defaultValue={a.providerAccountRef ?? ""} maxLength={200} hint="The learner's username or email on the provider's platform. Never record a password here." />
                  <CheckField name="providerConfirmed" defaultChecked={a.status === "confirmed"}>The provider has confirmed to the Foundation that this account exists. (Required for “Confirmed”.)</CheckField>
                  <Field label="Admin notes (administrators only)" name="adminNotes" rows={2} defaultValue={a.adminNotes ?? ""} maxLength={2000} />
                  <div><SubmitButton className="btn-sm" pendingLabel="Saving…">Save decision</SubmitButton></div>
                </ActionForm>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export async function PaymentsTab() {
  const [pays, dons] = await Promise.all([
    db.select({ p: payments, payer: users.name, email: users.email }).from(payments).innerJoin(users, eq(users.id, payments.payerUserId)).orderBy(desc(payments.createdAt)).limit(150),
    db.select().from(donations).orderBy(desc(donations.createdAt)).limit(150),
  ]);
  const shown = summariseMoney(pays.map((r) => r.p), dons);
  return (
    <>
      <div className="card">
        <h2 className="text-2xl">Membership payments</h2>
        <p className="mt-2 text-neutral-700">Membership fee revenue only. “Verified” means Paystack confirmed the amount and currency to this server (by direct verification or a signed webhook). Verified in this list: {formatGhs(shown.membershipRevenuePesewas)}.</p>
        {pays.length === 0 ? <p className="mt-4 text-neutral-700">No membership payments yet.</p> : (
          <div className="mt-5 overflow-x-auto">
            <table className="rtable">
              <thead><tr><th scope="col">Date</th><th scope="col">Payer</th><th scope="col">Category</th><th scope="col">Our reference</th><th scope="col">Provider reference</th><th scope="col">Amount</th><th scope="col">Status</th><th scope="col">Verified</th></tr></thead>
              <tbody>
                {pays.map(({ p, payer, email }) => (
                  <tr key={p.id}>
                    <td data-label="Date">{formatDate(p.createdAt)}</td>
                    <td data-label="Payer">{payer}<span className="block break-all text-xs text-neutral-600">{email}</span></td>
                    <td data-label="Category">{CATEGORY_LABEL[p.category]}</td>
                    <td data-label="Our reference" className="break-all font-mono text-xs">{p.reference}</td>
                    <td data-label="Provider reference" className="break-all font-mono text-xs">{p.providerRef ?? "—"}</td>
                    <td data-label="Amount">{formatGhs(p.amountPesewas)}</td>
                    <td data-label="Status"><StatusBadge status={p.status} label={p.status === "success" ? "verified" : p.status} />{p.note && <span className="mt-1 block text-xs text-neutral-600">{p.note}</span>}</td>
                    <td data-label="Verified">{p.verifiedAt ? `${formatDate(p.verifiedAt)} (${p.verifiedVia === "demo" ? "demo simulation" : p.verifiedVia})` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="card">
        <h2 className="text-2xl">Donations</h2>
        <p className="mt-2 text-neutral-700">Donations are recorded separately and are never added to membership revenue. Verified in this list: {formatGhs(shown.donationTotalPesewas)}.</p>
        {dons.length === 0 ? <p className="mt-4 text-neutral-700">No donations yet.</p> : (
          <div className="mt-5 overflow-x-auto">
            <table className="rtable">
              <thead><tr><th scope="col">Date</th><th scope="col">Donor</th><th scope="col">Our reference</th><th scope="col">Provider reference</th><th scope="col">Amount</th><th scope="col">Status</th><th scope="col">Verified</th></tr></thead>
              <tbody>
                {dons.map((d) => (
                  <tr key={d.id}>
                    <td data-label="Date">{formatDate(d.createdAt)}</td>
                    <td data-label="Donor">{d.donorName ?? "Name not given"}<span className="block break-all text-xs text-neutral-600">{d.email}</span></td>
                    <td data-label="Our reference" className="break-all font-mono text-xs">{d.reference}</td>
                    <td data-label="Provider reference" className="break-all font-mono text-xs">{d.providerRef ?? "—"}</td>
                    <td data-label="Amount">{formatGhs(d.amountPesewas)}</td>
                    <td data-label="Status"><StatusBadge status={d.status} label={d.status === "success" ? "verified" : d.status} />{d.note && <span className="mt-1 block text-xs text-neutral-600">{d.note}</span>}</td>
                    <td data-label="Verified">{d.verifiedAt ? `${formatDate(d.verifiedAt)} (${d.verifiedVia === "demo" ? "demo simulation" : d.verifiedVia})` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

export async function ComplimentaryTab() {
  const rows = await db.select({ m: memberships, name: users.name, email: users.email }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(inArray(memberships.fundingType, ["complimentary", "sponsored"])).orderBy(desc(memberships.updatedAt)).limit(100);
  const now = new Date();
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
      <div className="card">
        <h2 className="text-2xl">Grant a complimentary or sponsored membership</h2>
        <p className="mt-2 leading-relaxed text-neutral-700">For an existing account only. The membership becomes active for the current term, no payment record is created, and the grant is written to the audit log. It is shown as non-revenue everywhere.</p>
        <ActionForm action={adminGrantComplimentary} confirm="Grant this membership without payment? This is recorded in the audit log." className="mt-5 grid gap-4" resetOnSuccess>
          <Field label="Member's email" name="email" type="email" required />
          <Field label="Membership category" name="category" required options={[{ value: "bronze", label: "Bronze" }, { value: "affiliate", label: "Affiliate (approved organisations only)" }, { value: "beneficiary", label: "Beneficiary (already enrolled by an affiliate)" }]} />
          <Field label="Type" name="fundingType" required defaultValue="complimentary" options={[{ value: "complimentary", label: "Complimentary (Foundation waives the fee)" }, { value: "sponsored", label: "Sponsored (a sponsor covers the fee outside this site)" }]} />
          <Field label="Reason" name="reason" required rows={3} maxLength={500} hint="Recorded with the grant and visible to administrators." />
          <div><SubmitButton className="btn-sm" pendingLabel="Granting…">Grant membership</SubmitButton></div>
        </ActionForm>
      </div>
      <div className="card">
        <h2 className="text-2xl">Non-revenue memberships</h2>
        {rows.length === 0 ? <p className="mt-3 text-neutral-700">No complimentary or sponsored memberships have been granted.</p> : (
          <div className="mt-5 overflow-x-auto">
            <table className="rtable">
              <thead><tr><th scope="col">Member</th><th scope="col">Category</th><th scope="col">Type</th><th scope="col">Status</th><th scope="col">Expiry</th><th scope="col">Reason</th></tr></thead>
              <tbody>
                {rows.map(({ m, name, email }) => (
                  <tr key={m.id}>
                    <td data-label="Member">{name}<span className="block break-all text-xs text-neutral-600">{email}</span></td>
                    <td data-label="Category">{CATEGORY_LABEL[m.category]}</td>
                    <td data-label="Type">{FUNDING_LABEL[m.fundingType]}</td>
                    <td data-label="Status"><StatusBadge status={effectiveStatus(m, now)} /></td>
                    <td data-label="Expiry">{formatDate(m.expiresAt)}</td>
                    <td data-label="Reason">{m.grantReason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export async function ContentTab() {
  const [faqRows, optionRows] = await Promise.all([db.select().from(faqs).orderBy(asc(faqs.sortOrder), asc(faqs.id)), db.select().from(applicationOptions).orderBy(asc(applicationOptions.sortOrder), asc(applicationOptions.id))]);
  const flagged = faqRows.filter((f) => f.needsConfirmation).length;
  const unconfirmed = optionRows.filter((o) => !o.confirmed).length;
  return (
    <>
      {(flagged > 0 || unconfirmed > 0) && (
        <Notice tone="warning">
          <strong>Before launch:</strong> {flagged} FAQ answer(s) and {unconfirmed} application option(s) are still marked as needing Foundation confirmation. Figures, founder details, affiliations and funding percentages from the previous website have not been published; they are stored below each question for you to review.
        </Notice>
      )}
      <div className="card">
        <h2 className="text-2xl">Application subscription options</h2>
        <p className="mt-2 text-neutral-700">Shown on the Application form. Options not yet confirmed are labelled “to be confirmed” for applicants. The form never takes payment.</p>
        <ul className="mt-5 grid gap-4">
          {[...optionRows, null].map((o) => (
            <li key={o?.id ?? "new"} className="rounded-2xl bg-sand p-4">
              <ActionForm action={adminSaveOption} className="grid gap-3 lg:grid-cols-[1fr_6rem_auto] lg:items-end" resetOnSuccess={!o} messageBelow>
                <input type="hidden" name="id" value={o?.id ?? ""} />
                <Field label={o ? "Option wording" : "Add a new option"} name="label" required defaultValue={o?.label ?? ""} maxLength={200} />
                <Field label="Order" name="sortOrder" defaultValue={String(o?.sortOrder ?? (optionRows.length + 1) * 10)} inputMode="numeric" />
                <div className="grid gap-2">
                  <CheckField name="active" defaultChecked={o?.active ?? true}>Shown on the form</CheckField>
                  <CheckField name="confirmed" defaultChecked={o?.confirmed ?? false}>Fee, certificate terms and eligibility confirmed by the Foundation</CheckField>
                </div>
                <div className="lg:col-span-3"><SubmitButton className="btn-sm" pendingLabel="Saving…">{o ? "Save option" : "Add option"}</SubmitButton></div>
              </ActionForm>
            </li>
          ))}
        </ul>
      </div>
      <div className="card">
        <h2 className="text-2xl">Frequently asked questions</h2>
        <p className="mt-2 max-w-3xl text-neutral-700">Use <code className="rounded bg-neutral-100 px-1">{"{{bronze_fee}}"}</code>, <code className="rounded bg-neutral-100 px-1">{"{{affiliate_fee}}"}</code>, <code className="rounded bg-neutral-100 px-1">{"{{beneficiary_fee}}"}</code> and <code className="rounded bg-neutral-100 px-1">{"{{membership_period}}"}</code> in answers so they always match Settings.</p>
        <ul className="mt-5 grid gap-4">
          {[...faqRows, null].map((f) => (
            <li key={f?.id ?? "new"} className="rounded-2xl bg-sand p-4">
              {f?.needsConfirmation && <p className="mb-3"><StatusBadge status="pending" label="needs Foundation confirmation" /></p>}
              <ActionForm action={adminSaveFaq} className="grid gap-3" resetOnSuccess={!f} messageBelow>
                <input type="hidden" name="id" value={f?.id ?? ""} />
                <Field label={f ? "Question" : "Add a new question"} name="question" required defaultValue={f?.question ?? ""} maxLength={300} />
                <Field label="Answer" name="answer" required rows={4} defaultValue={f?.answer ?? ""} maxLength={4000} />
                {f?.legacyAnswer && (
                  <details className="rounded-xl bg-white p-3 text-sm ring-1 ring-black/10">
                    <summary className="font-semibold">Wording from the previous website (unverified, not published)</summary>
                    <p className="mt-2 leading-relaxed text-neutral-700">{f.legacyAnswer}</p>
                  </details>
                )}
                <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
                  <div className="w-24"><Field label="Order" name="sortOrder" defaultValue={String(f?.sortOrder ?? (faqRows.length + 1) * 10)} inputMode="numeric" /></div>
                  <CheckField name="published" defaultChecked={f?.published ?? true}>Published</CheckField>
                  <CheckField name="needsConfirmation" defaultChecked={f?.needsConfirmation ?? false}>Still needs Foundation confirmation</CheckField>
                </div>
                <div><SubmitButton className="btn-sm" pendingLabel="Saving…">{f ? "Save question" : "Add question"}</SubmitButton></div>
              </ActionForm>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function EnvRow({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-sand px-4 py-3">
      <span><strong>{label}</strong><span className="block text-sm text-neutral-700">{detail}</span></span>
      <StatusBadge status={ok ? "active" : "not_configured"} label={ok ? "configured" : "not configured"} />
    </li>
  );
}

export async function SettingsTab({ settings: s }: { settings: Settings }) {
  const baseUrl = await getBaseUrl();
  return (
    <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
      <div className="card">
        <h2 className="text-2xl">Settings</h2>
        <p className="mt-2 text-neutral-700">Every fee, link and policy shown on the site comes from here. Changes are recorded in the audit log.</p>
        <ActionForm action={adminSaveSettings} confirm="Save these settings? Fee changes apply to payments started from now on." className="mt-6 grid gap-8">
          <fieldset className="grid gap-4 sm:grid-cols-3">
            <legend className="mb-3 font-heading text-xl font-bold">Annual membership fees (GHS)</legend>
            <Field label="Bronze" name="bronze_fee" required defaultValue={s.bronze_fee} inputMode="decimal" />
            <Field label="Affiliate" name="affiliate_fee" required defaultValue={s.affiliate_fee} inputMode="decimal" />
            <Field label="Beneficiary (per person)" name="beneficiary_fee" required defaultValue={s.beneficiary_fee} inputMode="decimal" />
          </fieldset>
          <fieldset className="grid gap-4 sm:grid-cols-3">
            <legend className="mb-3 font-heading text-xl font-bold">Renewal</legend>
            <Field label="Renewal policy" name="renewal_policy" required defaultValue={s.renewal_policy} options={[{ value: "calendar_year", label: "Membership year (ends before the commencement date)" }, { value: "anniversary", label: "One year from payment" }]} />
            <Field label="Commencement date (MM-DD)" name="commencement_date" required defaultValue={s.commencement_date} hint="Start of the membership year, e.g. 01-01." />
            <Field label="Remind this many days before expiry" name="reminder_days" required defaultValue={s.reminder_days} inputMode="numeric" />
          </fieldset>
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 font-heading text-xl font-bold">Contact and providers</legend>
            <Field label="WhatsApp number" name="whatsapp_number" required defaultValue={s.whatsapp_number} inputMode="numeric" hint="Digits only, with country code." />
            <Field label="WATT Professional Studies URL" name="watt_url" type="url" required defaultValue={s.watt_url} />
            <Field label="Bonjour e-learning URL" name="bonjour_url" type="url" required defaultValue={s.bonjour_url} hint="Opened by members confirmed for Bonjour." />
            <Field label="WATT E-School URL" name="watt_eschool_url" type="url" required defaultValue={s.watt_eschool_url} hint="Opened by members confirmed for WATT E-School." />
          </fieldset>
          <fieldset className="grid gap-4 sm:grid-cols-3">
            <legend className="mb-3 font-heading text-xl font-bold">Donations</legend>
            <Field label="Donate button text" name="donate_button_text" required defaultValue={s.donate_button_text} maxLength={30} />
            <Field label="Minimum (GHS)" name="donation_min" required defaultValue={s.donation_min} inputMode="decimal" />
            <Field label="Maximum (GHS)" name="donation_max" required defaultValue={s.donation_max} inputMode="decimal" />
          </fieldset>
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 font-heading text-xl font-bold">Paystack</legend>
            <Field label="Payment channels" name="paystack_channels" required defaultValue={s.paystack_channels} hint="Comma-separated, e.g. card,mobile_money." />
            <Field label="Public key (for reference)" name="paystack_public_key" defaultValue={s.paystack_public_key} hint="pk_test_… or pk_live_… only. The secret key is set in the server environment, never here." />
          </fieldset>
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 font-heading text-xl font-bold">SMS (optional)</legend>
            <Field label="Sender ID" name="sms_sender_id" defaultValue={s.sms_sender_id} maxLength={11} hint="Must be registered with your SMS provider." />
            <div className="self-center"><CheckField name="sms_enabled" defaultChecked={s.sms_enabled === "true"}>Send SMS to members who have consented</CheckField></div>
          </fieldset>
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 font-heading text-xl font-bold">Volunteers</legend>
            <div className="grid content-start gap-3">
              <CheckField name="volunteer_open" defaultChecked={s.volunteer_open === "true"}>Accept volunteer applications on the website</CheckField>
              <CheckField name="volunteer_require_checks" defaultChecked={s.volunteer_require_checks === "true"}>Before a volunteer can be approved, require both references to be checked and the Foundation&apos;s safeguarding requirements to be met (recommended)</CheckField>
            </div>
            <Field label="Minimum age to volunteer" name="volunteer_min_age" required defaultValue={s.volunteer_min_age} inputMode="numeric" />
          </fieldset>
          <div><SubmitButton pendingLabel="Saving…">Save settings</SubmitButton></div>
        </ActionForm>
      </div>
      <div className="card content-start">
        <h2 className="text-2xl">Server configuration</h2>
        <p className="mt-2 text-neutral-700">Secrets live in environment variables and are never shown or stored in the database.</p>
        <ul className="mt-5 grid gap-3">
          <EnvRow label="Paystack secret key" ok={paystackConfigured()} detail="PAYSTACK_SECRET_KEY. Needed for checkout and verification." />
          <EnvRow label="Email (SMTP)" ok={emailConfigured()} detail="SMTP_HOST, SMTP_USER, SMTP_PASS, EMAIL_FROM. Needed for password links, receipts and reminders." />
          <EnvRow label="SMS API key" ok={smsKeyConfigured()} detail="SMS_API_KEY. Also needs a sender ID and the switch on the left." />
          <EnvRow label="Reminder job secret" ok={!!process.env.CRON_SECRET} detail="CRON_SECRET. Lets a scheduler call the daily reminder job." />
          <EnvRow label="Public site address" ok={!!process.env.APP_URL} detail="APP_URL. Required for emailed links (password reset, invitations); also used for Paystack callbacks." />
        </ul>
        {!process.env.APP_URL && !isDemoMode() && (
          <div className="mt-5"><Notice tone="warning"><strong>Password-reset and invitation emails are switched off.</strong> APP_URL is not set, and links in emails are never built from the visitor&apos;s request for security reasons. Set APP_URL to this site&apos;s public address and restart.</Notice></div>
        )}
        <h3 className="mt-6 text-lg">Paystack webhook URL</h3>
        <p className="mt-1 break-all rounded-xl bg-sand p-3 font-mono text-sm">{baseUrl}/api/paystack/webhook</p>
        <p className="mt-2 text-sm text-neutral-700">Add this in the Paystack dashboard. Webhooks are accepted only with a valid Paystack signature.</p>
        {isDemoMode() && <div className="mt-5"><Notice tone="warning">Demo mode is ON: sample accounts exist with a password that is shown on the login page, and payment simulation is available while Paystack is not configured. Before launch, switch it off in demo.config.json and set APP_URL; the sample accounts and their records are then removed at the next start.</Notice></div>}
      </div>
    </div>
  );
}

export async function AuditTab() {
  const [rows, deliveries] = await Promise.all([
    db.select({ a: auditLog, actor: users.email }).from(auditLog).leftJoin(users, eq(users.id, auditLog.actorUserId)).orderBy(desc(auditLog.createdAt)).limit(200),
    db.select().from(outbox).orderBy(desc(outbox.createdAt)).limit(50),
  ]);
  return (
    <>
      <div className="card">
        <h2 className="text-2xl">Audit log</h2>
        <p className="mt-2 text-neutral-700">The most recent 200 important actions. Entries cannot be edited or deleted from the site.</p>
        {rows.length === 0 ? <p className="mt-4 text-neutral-700">Nothing recorded yet.</p> : (
          <div className="mt-5 overflow-x-auto">
            <table className="rtable">
              <thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">Action</th><th scope="col">Record</th><th scope="col">Detail</th></tr></thead>
              <tbody>
                {rows.map(({ a, actor }) => (
                  <tr key={a.id}>
                    <td data-label="When" className="whitespace-nowrap">{formatDateTime(a.createdAt)}</td>
                    <td data-label="Who" className="break-all">{actor ?? "System / visitor"}</td>
                    <td data-label="Action" className="font-mono text-xs">{a.action}</td>
                    <td data-label="Record">{a.entity}{a.entityId ? ` #${a.entityId}` : ""}</td>
                    <td data-label="Detail">{a.detail ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="card">
        <h2 className="text-2xl">Email and SMS delivery log</h2>
        <p className="mt-2 text-neutral-700">What the site tried to send and what actually happened. “Not configured” means nothing left the server. One-time links are never stored.</p>
        {deliveries.length === 0 ? <p className="mt-4 text-neutral-700">Nothing sent yet.</p> : (
          <div className="mt-5 overflow-x-auto">
            <table className="rtable">
              <thead><tr><th scope="col">When</th><th scope="col">Channel</th><th scope="col">To</th><th scope="col">Subject</th><th scope="col">Result</th></tr></thead>
              <tbody>
                {deliveries.map((d) => (
                  <tr key={d.id}>
                    <td data-label="When" className="whitespace-nowrap">{formatDateTime(d.createdAt)}</td>
                    <td data-label="Channel" className="uppercase">{d.channel}</td>
                    <td data-label="To" className="break-all">{d.recipient}</td>
                    <td data-label="Subject">{d.subject ?? d.body.slice(0, 60)}</td>
                    <td data-label="Result"><StatusBadge status={d.status} />{d.error && <span className="mt-1 block text-xs text-neutral-600">{d.error}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
