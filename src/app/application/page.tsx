import { asc, eq } from "drizzle-orm";
import { ActionForm, ApplicantStatusFields, CheckField, Field, FieldError, SubmitButton } from "@/components/forms";
import { Notice, PageHero } from "@/components/site-chrome";
import { db } from "@/db";
import { applicationOptions } from "@/db/schema";
import { submitApplicationAction } from "@/lib/actions/public";
import { getSettings } from "@/lib/auth";
import { COURSE_CATEGORIES } from "@/lib/content";

export const metadata = { title: "Application" };

export default async function ApplicationPage() {
  await getSettings();
  const options = await db.select().from(applicationOptions).where(eq(applicationOptions.active, true)).orderBy(asc(applicationOptions.sortOrder), asc(applicationOptions.id));
  const unconfirmed = options.some((o) => !o.confirmed);

  return (
    <>
      <PageHero title="Apply for scholarship and training opportunities in technology and other professional fields." kicker="Application" />
      <section className="section bg-sand">
        <div className="container-page max-w-3xl">
          <Notice>This local form records your application for Foundation review. It does not collect payment or guarantee a scholarship or training place. The Foundation will contact you about next steps.</Notice>

          <div className="card mt-8">
            <h2 className="text-2xl">Your application</h2>
            <p className="mt-2 text-neutral-700">
              Fields marked <span className="font-bold text-coral-dark">*</span> are required.
            </p>
            <ActionForm action={submitApplicationAction} className="mt-6 grid gap-6" resetOnSuccess>
              <Field label="Full name" name="fullName" required autoComplete="name" maxLength={120} />
              <div className="grid gap-6 sm:grid-cols-2">
                <Field label="Phone number" name="phone" type="tel" required autoComplete="tel" inputMode="tel" placeholder="024 000 0000" />
                <Field label="Email address" name="email" type="email" required autoComplete="email" />
              </div>

              <fieldset>
                <legend className="label">
                  Course categories <span className="text-coral-dark" aria-hidden="true">*</span> <span className="font-normal text-neutral-600">(select all that apply)</span>
                </legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {COURSE_CATEGORIES.map((c) => (
                    <CheckField key={c} name="categories" value={c} hideError>
                      {c}
                    </CheckField>
                  ))}
                </div>
                <FieldError name="categories" />
              </fieldset>

              <Field label="Course name(s)" name="courseNames" required rows={3} maxLength={500} hint="List the course or courses you are interested in. Availability must be confirmed by the Foundation and the provider." />
              <Field label="Institution or organisation" name="institution" required maxLength={200} hint="Enter “None” if this does not apply to you." />
              <ApplicantStatusFields />

              <div>
                <Field label="Subscription option" name="optionId" required options={options.map((o) => ({ value: String(o.id), label: o.confirmed ? o.label : `${o.label} (to be confirmed)` }))} hint="Choosing an option here does not charge you. No payment is taken through this form." />
                {unconfirmed && <p className="hint">Fees, certificate terms and eligibility for options marked “to be confirmed” are awaiting confirmation by the Foundation and may change.</p>}
              </div>

              <CheckField name="consent" required>
                I have read the rules on this page, and I consent to the Foundation using the information I have provided to review my application. <span className="text-coral-dark" aria-hidden="true">*</span>
              </CheckField>

              <div>
                <SubmitButton pendingLabel="Sending your application…">Submit application</SubmitButton>
              </div>
            </ActionForm>
          </div>
        </div>
      </section>
    </>
  );
}
