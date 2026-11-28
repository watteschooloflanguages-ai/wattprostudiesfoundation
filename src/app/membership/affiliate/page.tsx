import Image from "next/image";
import { IMG } from "@/assets/images";
import Link from "next/link";
import { ActionForm, CheckField, Field, PasswordField, SubmitButton } from "@/components/forms";
import { CheckList, Notice, PageHero } from "@/components/site-chrome";
import { applyAffiliateAction } from "@/lib/actions/affiliate";
import { getCurrentUser, getSettings } from "@/lib/auth";
import { ORG_TYPES } from "@/lib/content";
import { feeLabels } from "@/lib/settings";

export const metadata = { title: "Affiliate Membership" };

export default async function AffiliatePage() {
  const [user, settings] = await Promise.all([getCurrentUser(), getSettings()]);
  const fees = feeLabels(settings);
  return (
    <>
      <PageHero title="Affiliate Membership" kicker="For organisations" breadcrumbs={[{ label: "Join Membership", href: "/membership" }]}>
        <p>Organisations submit an application for review. After approval and with an active membership, they can manage eligible beneficiary enrolments.</p>
      </PageHero>
      <section className="section bg-sand">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <Image src={IMG.affiliateMembership} alt="Handshake graphic labelled “Affiliate Membership”." sizes="320px" className="h-auto w-full max-w-xs rounded-3xl" />
            <h2 className="mt-8 text-2xl">Who can apply</h2>
            <ul className="mt-4 list-disc space-y-1.5 pl-6 leading-relaxed text-neutral-800">
              {ORG_TYPES.map((t) => (
                <li key={t.key}>{t.plural}</li>
              ))}
            </ul>
            <h2 className="mt-8 text-2xl">How it works</h2>
            <ol className="mt-4 list-decimal space-y-2 pl-6 leading-relaxed text-neutral-800">
              <li>Submit your organisation&apos;s details. No fee is taken at this stage.</li>
              <li>The Foundation reviews the application and approves or declines it.</li>
              <li>If approved, pay the annual affiliate fee of {fees.affiliate} to activate your membership.</li>
              <li>Enrol eligible beneficiaries at {fees.beneficiary} per person per year.</li>
            </ol>
            <div className="mt-8">
              <CheckList items={["An Affiliate-Dashboard to manage beneficiaries and renewals.", "Each beneficiary sets up and controls their own account.", "An optional listing in the public Affiliate Directory."]} />
            </div>
            <div className="mt-8">
              <Notice tone="warning">Only approved affiliates with an active membership may register beneficiaries. Pending, rejected, inactive or expired affiliates may not.</Notice>
            </div>
          </div>

          <div className="card" id="register">
            {user?.affiliateId ? (
              <>
                <h2 className="text-2xl">Your organisation has applied</h2>
                <p className="mt-3 text-neutral-700">Check your application and membership status in your Affiliate-Dashboard.</p>
                <Link href="/dashboard/affiliate" className="btn btn-primary mt-6">Open Affiliate-Dashboard</Link>
              </>
            ) : user?.role === "admin" ? (
              <>
                <h2 className="text-2xl">Affiliate registration</h2>
                <p className="mt-3 text-neutral-700">Administrator accounts cannot apply as an affiliate. Review applications in the Admin-Dashboard.</p>
              </>
            ) : (
              <>
                <h2 className="text-2xl">Affiliate registration</h2>
                <p className="mt-2 text-neutral-700">
                  Fields marked <span className="font-bold text-coral-dark">*</span> are required.
                </p>
                <ActionForm action={applyAffiliateAction} className="mt-6 grid gap-5">
                  <fieldset className="grid gap-5">
                    <legend className="mb-4 font-heading text-xl font-bold">Organisation</legend>
                    <Field label="Organisation name" name="orgName" required maxLength={200} autoComplete="organization" />
                    <Field label="Organisation type" name="orgType" required options={ORG_TYPES.map((t) => ({ value: t.key, label: t.label }))} />
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Field label="Registration number" name="registrationNumber" required maxLength={100} />
                      <Field label="Location" name="location" required maxLength={200} placeholder="Town or district, region" />
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Field label="Organisation phone" name="orgPhone" type="tel" required inputMode="tel" placeholder="030 000 0000" />
                      <Field label="Website" name="website" type="url" inputMode="url" placeholder="https://" />
                    </div>
                    <Field label="Organisation logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp" hint="PNG, JPG or WebP, 2 MB maximum." />
                    <CheckField name="directoryConsent">We agree to our organisation&apos;s name, type, location, website and logo appearing in the public Affiliate Directory once approved and active. This is optional and can be changed later.</CheckField>
                  </fieldset>

                  {user ? (
                    <Notice>You are applying with your existing account, <strong>{user.email}</strong>.</Notice>
                  ) : (
                    <fieldset className="grid gap-5 border-t border-neutral-200 pt-6">
                      <legend className="mb-1 font-heading text-xl font-bold">Your account</legend>
                      <p className="text-neutral-700">
                        Already have an account? <Link href="/login" className="link">Sign in first</Link>, then return to this form.
                      </p>
                      <Field label="Account name" name="name" required autoComplete="name" maxLength={120} hint="The person responsible for this application." />
                      <div className="grid gap-5 sm:grid-cols-2">
                        <Field label="Account email" name="email" type="email" required autoComplete="email" />
                        <Field label="Account phone" name="phone" type="tel" required autoComplete="tel" inputMode="tel" />
                      </div>
                      <PasswordField label="Password" name="password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." />
                      <PasswordField label="Confirm password" name="confirmPassword" autoComplete="new-password" />
                    </fieldset>
                  )}

                  <CheckField name="declaration" required>
                    The information given is accurate and I am authorised to apply on behalf of this organisation. I understand the application will be reviewed and approval is not guaranteed. <span className="text-coral-dark" aria-hidden="true">*</span>
                  </CheckField>
                  <div>
                    <SubmitButton pendingLabel="Submitting application…">Submit for review</SubmitButton>
                  </div>
                </ActionForm>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
