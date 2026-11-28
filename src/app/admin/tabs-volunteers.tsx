import { asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import Link from "next/link";
import type { ReactNode } from "react";
import { ActionForm, CheckField, Field, SubmitButton } from "@/components/forms";
import { Notice, StatusBadge } from "@/components/site-chrome";
import { db } from "@/db";
import { users, volunteerRoles, volunteers } from "@/db/schema";
import { adminReviewVolunteer, adminSaveVolunteerRole } from "@/lib/actions/admin";
import { VOLUNTEER_STATUSES, ageOn, formatDate, formatDateTime } from "@/lib/rules";
import type { Settings } from "@/lib/settings";

const like = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

function Item({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2 lg:col-span-3" : undefined}>
      <dt className="font-semibold text-neutral-600">{label}</dt>
      <dd className="whitespace-pre-line break-words">{children || "Not given"}</dd>
    </div>
  );
}

function Part({ letter, title, children }: { letter: string; title: string; children: ReactNode }) {
  return (
    <div className="border-t border-neutral-200 pt-4">
      <h4 className="text-base">
        <span className="text-coral-dark">Section {letter}:</span> {title}
      </h4>
      <dl className="mt-3 grid gap-x-6 gap-y-3 text-[0.95rem] sm:grid-cols-2 lg:grid-cols-3">{children}</dl>
    </div>
  );
}

export async function VolunteersTab({ q, settings }: { q: string; settings: Settings }) {
  const requireChecks = settings.volunteer_require_checks === "true";
  const [rows, roles] = await Promise.all([
    db
      .select({ v: volunteers, name: users.name, email: users.email, phone: users.phone })
      .from(volunteers)
      .innerJoin(users, eq(users.id, volunteers.userId))
      .where(q ? or(...[users.name, users.email, volunteers.areas, volunteers.expertise, volunteers.region, volunteers.district, volunteers.community, volunteers.preferredRegion].map((column) => ilike(column, like(q)))) : undefined)
      .orderBy(sql`case ${volunteers.status} when 'pending' then 0 when 'reviewing' then 1 when 'approved' then 2 else 3 end`, desc(volunteers.createdAt))
      .limit(100),
    db.select().from(volunteerRoles).orderBy(asc(volunteerRoles.sortOrder), asc(volunteerRoles.id)),
  ]);

  return (
    <>
      <div className="card">
        <h2 className="text-2xl">Volunteer applications</h2>
        <p className="mt-2 max-w-3xl leading-relaxed text-neutral-700">
          Applications to the Volunteer Recruitment and Community Development Programme. Approving a volunteer does not create a membership or a payment.{" "}
          {requireChecks
            ? "Checks are switched on: nobody can be approved until both references have been checked and the Foundation's safeguarding requirements have been met."
            : "Checks are switched OFF in Settings, so volunteers can be approved without recorded reference checks or safeguarding requirements."}
        </p>
        {!requireChecks && (
          <div className="mt-4">
            <Notice tone="warning">Volunteers are placed in communities and schools. Switching the checks back on in Settings is strongly recommended.</Notice>
          </div>
        )}
        <form action="/admin" method="get" role="search" className="mt-5 flex flex-wrap items-end gap-3">
          <input type="hidden" name="tab" value="volunteers" />
          <label className="min-w-0 flex-1 basis-64">
            <span className="label">Search by name, email, region, district, community, assignment or expertise</span>
            <input name="q" defaultValue={q} className="input" type="search" />
          </label>
          <button type="submit" className="btn-sm min-h-12">Search</button>
          {q && <Link href="/admin?tab=volunteers" className="btn-sm-outline min-h-12">Clear</Link>}
        </form>
      </div>

      {rows.length === 0 ? (
        <p className="card">{q ? `No volunteer applications match “${q}”.` : "No volunteer applications yet."}</p>
      ) : (
        <ul className="grid gap-5">
          {rows.map(({ v, name, email, phone }) => {
            const age = v.dateOfBirth ? ageOn(v.dateOfBirth) : null;
            return (
              <li key={v.id} className="card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-xl">{name}</h3>
                    <p className="break-all text-neutral-700">{email}{phone ? ` · ${phone}` : ""}{v.whatsapp ? ` · WhatsApp ${v.whatsapp}` : ""}</p>
                    <p className="text-neutral-700">{[v.community, v.district, v.region].filter(Boolean).join(", ") || v.location}</p>
                  </div>
                  <StatusBadge status={v.status} />
                </div>
                <dl className="mt-4 grid gap-x-6 gap-y-3 text-[0.95rem] sm:grid-cols-2 lg:grid-cols-3">
                  <Item label="Preferred assignment">{v.areas}</Item>
                  <Item label="Area of service and region">{[v.serviceAreas, v.preferredRegion].filter(Boolean).join(" · ")}</Item>
                  <Item label="Availability">{v.availability}</Item>
                  <Item label="Highest qualification">{[v.qualification, v.course, v.completionYear].filter(Boolean).join(" · ")}</Item>
                  <Item label="Occupation and experience">{[v.occupation, v.yearsExperience !== null ? `${v.yearsExperience} year(s)` : null].filter(Boolean).join(" · ")}</Item>
                  <Item label="Applied">{formatDateTime(v.createdAt)}</Item>
                </dl>

                <details className="mt-5 rounded-2xl bg-sand p-4">
                  <summary className="font-heading font-bold">Full application (sections A to G)</summary>
                  <div className="mt-4 grid gap-4">
                    <Part letter="A" title="Personal information">
                      <Item label="Date of birth">{v.dateOfBirth ? `${formatDate(new Date(`${v.dateOfBirth}T00:00:00Z`))}${age !== null ? ` (age ${age})` : ""}` : null}</Item>
                      <Item label="Gender">{v.gender}</Item>
                      <Item label="Nationality">{v.nationality}</Item>
                      <Item label="Residential address">{v.address}</Item>
                      <Item label="Region">{v.region}</Item>
                      <Item label="District/Municipality">{v.district}</Item>
                      <Item label="Community">{v.community}</Item>
                      <Item label="Telephone">{phone}</Item>
                      <Item label="WhatsApp">{v.whatsapp}</Item>
                    </Part>
                    <Part letter="B" title="Educational background">
                      <Item label="Highest educational qualification">{v.qualification}</Item>
                      <Item label="Name of institution">{v.institution}</Item>
                      <Item label="Course of study">{v.course}</Item>
                      <Item label="Year of completion">{v.completionYear}</Item>
                      <Item label="Professional qualification">{v.professionalQualification}</Item>
                    </Part>
                    <Part letter="C" title="Professional background">
                      <Item label="Current occupation">{v.occupation}</Item>
                      <Item label="Employer/Organization">{v.employer}</Item>
                      <Item label="Years of work experience">{v.yearsExperience}</Item>
                      <Item label="Areas of professional expertise" wide>{v.expertise}</Item>
                      <Item label="Previous volunteer or NGO experience" wide>{v.previousExperience}</Item>
                    </Part>
                    <Part letter="D" title="Volunteer interest and availability">
                      <Item label="Why they want to volunteer" wide>{v.motivation}</Item>
                      <Item label="Preferred volunteer assignment">{v.areas}</Item>
                      <Item label="Preferred area of service">{v.serviceAreas}</Item>
                      <Item label="Preferred region">{v.preferredRegion}</Item>
                      <Item label="Availability">{v.availability}</Item>
                    </Part>
                    <Part letter="E" title="Digital skills and IT knowledge">
                      {(v.digitalSkills ?? "").split("; ").filter(Boolean).map((entry) => {
                        const [skill, level] = entry.split(": ");
                        return <Item key={skill} label={skill}>{level}</Item>;
                      })}
                    </Part>
                    <Part letter="F" title="References">
                      <Item label="Reference 1">{[v.ref1Name, v.ref1Org, v.ref1Phone, v.ref1Email].filter(Boolean).join("\n")}</Item>
                      <Item label="Reference 2">{[v.ref2Name, v.ref2Org, v.ref2Phone, v.ref2Email].filter(Boolean).join("\n")}</Item>
                    </Part>
                    <Part letter="G" title="Declaration">
                      <Item label="Signed (typed name)">{v.signatureName}</Item>
                      <Item label="Declaration agreed">{formatDateTime(v.consentAt)}</Item>
                    </Part>
                  </div>
                </details>

                <ActionForm action={adminReviewVolunteer} confirm={`Save this review for ${name}? They are notified if the status changes.`} className="mt-5 grid gap-4 border-t border-neutral-200 pt-5 lg:grid-cols-2" messageBelow>
                  <input type="hidden" name="volunteerId" value={v.id} />
                  <div className="grid content-start gap-3">
                    <CheckField name="referencesChecked" defaultChecked={!!v.referencesCheckedAt}>
                      Both referees have been contacted and the references are satisfactory.{v.referencesCheckedAt ? ` (Recorded ${formatDate(v.referencesCheckedAt)}.)` : ""}
                    </CheckField>
                    <CheckField name="safeguardingBriefed" defaultChecked={!!v.safeguardingBriefedAt}>
                      This applicant has met the Foundation&apos;s safeguarding requirements and accepted the Volunteer Recruitment Policy and Code of Conduct.{v.safeguardingBriefedAt ? ` (Recorded ${formatDate(v.safeguardingBriefedAt)}.)` : ""}
                    </CheckField>
                    <Field label="Status" name="status" required defaultValue={v.status} options={VOLUNTEER_STATUSES.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))} />
                  </div>
                  <Field label="Private notes (administrators only)" name="adminNotes" rows={5} defaultValue={v.adminNotes ?? ""} maxLength={4000} hint="For example the community the volunteer is placed in, or training completed." />
                  <div className="flex flex-wrap gap-3 lg:col-span-2">
                    <SubmitButton className="btn-sm" pendingLabel="Saving…">Save review</SubmitButton>
                    <Link href={`/admin?tab=messages&to=${encodeURIComponent(email)}`} className="btn-sm-outline">Message</Link>
                  </div>
                </ActionForm>
              </li>
            );
          })}
        </ul>
      )}

      <div className="card">
        <h2 className="text-2xl">Volunteer assignments shown on the public page and the form</h2>
        <p className="mt-2 max-w-3xl text-neutral-700">These are the choices under “Preferred volunteer assignment”. The eight from the Foundation&apos;s application form are listed; add, reword or hide them here as the programme changes.</p>
        <ul className="mt-5 grid gap-4">
          {[...roles, null].map((r) => (
            <li key={r?.id ?? "new"} className="rounded-2xl bg-sand p-4">
              <ActionForm action={adminSaveVolunteerRole} className="grid gap-3" resetOnSuccess={!r} messageBelow>
                <input type="hidden" name="id" value={r?.id ?? ""} />
                <div className="grid gap-3 lg:grid-cols-[1fr_6rem]">
                  <Field label={r ? "Assignment" : "Add a new assignment"} name="label" required defaultValue={r?.label ?? ""} maxLength={120} />
                  <Field label="Order" name="sortOrder" defaultValue={String(r?.sortOrder ?? (roles.length + 1) * 10)} inputMode="numeric" />
                </div>
                <Field label="Short description" name="description" rows={2} defaultValue={r?.description ?? ""} maxLength={400} />
                <div className="flex flex-wrap gap-x-6 gap-y-2">
                  <CheckField name="active" defaultChecked={r?.active ?? true}>Shown on the page and the form</CheckField>
                  <CheckField name="confirmed" defaultChecked={r?.confirmed ?? true}>Confirmed by the Foundation</CheckField>
                </div>
                <div><SubmitButton className="btn-sm" pendingLabel="Saving…">{r ? "Save assignment" : "Add assignment"}</SubmitButton></div>
              </ActionForm>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
