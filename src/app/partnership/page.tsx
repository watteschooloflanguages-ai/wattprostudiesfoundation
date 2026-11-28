import { ActionForm, CheckField, Field, FieldError, SubmitButton } from "@/components/forms";
import { Notice, PageHero } from "@/components/site-chrome";
import { submitPartnershipAction } from "@/lib/actions/public";
import {
  GHANA_REGIONS,
  PARTNERSHIP_AGREEMENTS,
  PARTNERSHIP_BENEFICIARIES,
  PARTNERSHIP_BENEFICIARY_RANGES,
  PARTNERSHIP_MEMBER_RANGES,
  PARTNERSHIP_METHODS,
  PARTNERSHIP_ORG_TYPES,
  PARTNERSHIP_START_DATES,
  PARTNERSHIP_TRAINING,
} from "@/lib/content";
import { getSettings } from "@/lib/auth";

export const metadata = { title: "Partnership Opportunity" };

function ChoiceGroup({ name, label, options }: { name: string; label: string; options: readonly string[] }) {
  return (
    <fieldset>
      <legend className="label">{label} <span className="text-coral-dark" aria-hidden="true">*</span></legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <CheckField key={option} name={name} value={option} hideError>{option}</CheckField>
        ))}
      </div>
      <FieldError name={name} />
    </fieldset>
  );
}

export default async function PartnershipPage() {
  await getSettings();
  return (
    <>
      <PageHero title="Partnership Opportunity" kicker="Working together">
        <p>Tell us about your organisation, the people you hope to reach, and how we can work together.</p>
      </PageHero>
      <section className="section bg-sand">
        <div className="container-page max-w-3xl">
          <Notice>This proposal is free to submit and will be reviewed by the Foundation. Submission does not guarantee approval, funding, membership or a training place.</Notice>
          <div className="card mt-8">
            <h2 className="text-2xl">Partnership proposal</h2>
            <p className="mt-2 text-neutral-700">Fields marked <span className="font-bold text-coral-dark">*</span> are required. Select all that apply where indicated.</p>
            <nav aria-label="Partnership form sections" className="mt-5">
              <p className="text-sm font-semibold text-neutral-700">Jump to a section</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {[
                  ["partnership-organisation", "Organisation"],
                  ["partnership-contact", "Contact person"],
                  ["partnership-purpose", "Purpose"],
                  ["partnership-beneficiaries", "Beneficiaries and training"],
                  ["partnership-agreement", "Contribution and agreement"],
                ].map(([id, label]) => (
                  <li key={id}><a href={`#${id}`} className="btn-sm-outline">{label}</a></li>
                ))}
              </ul>
            </nav>
            <ActionForm action={submitPartnershipAction} className="mt-7 grid gap-7" resetOnSuccess>
              <fieldset id="partnership-organisation" className="grid scroll-mt-28 gap-5">
                <legend className="mb-1 font-heading text-xl font-bold">Organisation</legend>
                <Field label="Organisation type" name="organizationType" required options={PARTNERSHIP_ORG_TYPES.map((value) => ({ value, label: value }))} />
                <Field label="Organisation name" name="organization" required maxLength={200} autoComplete="organization" />
                <Field label="Organisation website" name="organizationWebsite" type="url" inputMode="url" placeholder="https://" />
              </fieldset>

              <fieldset id="partnership-contact" className="grid scroll-mt-28 gap-5 border-t border-neutral-200 pt-6">
                <legend className="mb-1 font-heading text-xl font-bold">Contact person</legend>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Title" name="contactTitle" required options={["Mr.", "Ms.", "Mrs.", "Dr.", "Rev."].map((value) => ({ value, label: value }))} />
                  <Field label="Name" name="contactName" required autoComplete="name" maxLength={120} />
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Email" name="contactEmail" type="email" required autoComplete="email" />
                  <Field label="Phone number" name="phone" type="tel" required autoComplete="tel" inputMode="tel" placeholder="+233 24 000 0000" />
                </div>
                <Field label="Contact person's website" name="contactWebsite" type="url" inputMode="url" placeholder="https://" />
              </fieldset>

              <fieldset id="partnership-purpose" className="grid scroll-mt-28 gap-5 border-t border-neutral-200 pt-6">
                <legend className="mb-1 font-heading text-xl font-bold">Partnership purpose</legend>
                <Field label="State the partnership purpose" name="purpose" required rows={5} maxLength={3000} />
                <ChoiceGroup name="collaborationMethods" label="How can we work together? (select all that apply)" options={PARTNERSHIP_METHODS} />
                <Field label="Location" name="location" required options={GHANA_REGIONS.map((value) => ({ value, label: value }))} />
                <Field label="Expected start date" name="startDate" required options={PARTNERSHIP_START_DATES.map((value) => ({ value, label: value }))} />
              </fieldset>

              <fieldset id="partnership-beneficiaries" className="grid scroll-mt-28 gap-5 border-t border-neutral-200 pt-6">
                <legend className="mb-1 font-heading text-xl font-bold">Beneficiaries and training</legend>
                <ChoiceGroup name="beneficiaries" label="Who will benefit? (select all that apply)" options={PARTNERSHIP_BENEFICIARIES} />
                <Field label="Expected number of beneficiaries" name="expectedBeneficiaries" required options={PARTNERSHIP_BENEFICIARY_RANGES.map((value) => ({ value, label: value }))} />
                <ChoiceGroup name="trainingCourses" label="IT careers training interests (select all that apply)" options={PARTNERSHIP_TRAINING} />
                <Field label="Expected members in the first year" name="expectedMembers" required options={PARTNERSHIP_MEMBER_RANGES.map((value) => ({ value, label: value }))} />
              </fieldset>

              <fieldset id="partnership-agreement" className="grid scroll-mt-28 gap-5 border-t border-neutral-200 pt-6">
                <legend className="mb-1 font-heading text-xl font-bold">Contribution and agreement</legend>
                <Field label="State your organisation's contribution" name="contribution" required rows={4} maxLength={3000} />
                <Field label="What do you expect from Nana Bene I Foundation?" name="expectations" rows={4} maxLength={3000} />
                <Field label="Proposed agreement" name="agreement" required options={PARTNERSHIP_AGREEMENTS.map((value) => ({ value, label: value }))} />
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Approved by" name="approvedBy" maxLength={120} />
                  <Field label="Date approved" name="approvedDate" type="date" />
                </div>
              </fieldset>

              <CheckField name="declaration" required>
                I declare that the information provided is accurate to the best of my knowledge and Nana Bene I Foundation may use it for the intended purpose. <span className="text-coral-dark" aria-hidden="true">*</span>
              </CheckField>

              <div><SubmitButton pendingLabel="Submitting proposal…">Submit partnership proposal</SubmitButton></div>
            </ActionForm>
          </div>
        </div>
      </section>
    </>
  );
}
