import Image from "next/image";
import { IMG } from "@/assets/images";
import Link from "next/link";
import { ActionForm, CheckField, Field, PasswordField, SubmitButton } from "@/components/forms";
import { CheckList, Notice, PageHero } from "@/components/site-chrome";
import { payMembershipAction } from "@/lib/actions/member";
import { registerBronzeAction } from "@/lib/actions/auth";
import { getCurrentUser, getSettings } from "@/lib/auth";
import { BRONZE_BENEFITS } from "@/lib/content";
import { feeLabels, policyText } from "@/lib/settings";

export const metadata = { title: "Bronze Membership" };

export default async function BronzePage() {
  const [user, settings] = await Promise.all([getCurrentUser(), getSettings()]);
  const fee = feeLabels(settings).bronze;
  return (
    <>
      <PageHero title="Bronze Membership" kicker="For individuals" breadcrumbs={[{ label: "Join Membership", href: "/membership" }]}>
        <p>For individuals who want to support access to IT learning and manage their own membership.</p>
      </PageHero>
      <section className="section bg-sand">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <div className="flex items-center gap-5">
              <Image src={IMG.bronzeMembership} alt="Medal graphic used to represent Bronze membership." className="h-28 w-28" />
              <div>
                <p className="text-3xl font-bold text-plum">{fee}</p>
                <p className="text-neutral-700">per year</p>
              </div>
            </div>
            <h2 className="mt-8 text-2xl">What Bronze membership gives you</h2>
            <div className="mt-5">
              <CheckList items={BRONZE_BENEFITS} />
            </div>
            <div className="mt-8 grid gap-4">
              <Notice tone="warning">
                <strong>Membership does not guarantee a scholarship place.</strong> Scholarship applications and learning-platform access are separate processes, each reviewed by the Foundation.
              </Notice>
              <Notice>{policyText(settings)}</Notice>
            </div>
            <p className="mt-6 text-sm text-neutral-600">The medal is a membership graphic only. It is not an award or certificate.</p>
          </div>

          <div className="card" id="register">
            {user ? (
              <>
                <h2 className="text-2xl">You are signed in</h2>
                {user.role === "admin" ? (
                  <p className="mt-3 text-neutral-700">Administrator accounts do not hold memberships.</p>
                ) : (
                  <>
                    <p className="mt-3 leading-relaxed text-neutral-700">Pay or renew your Bronze membership ({fee} per year) with your existing account, {user.email}.</p>
                    <ActionForm action={payMembershipAction} className="mt-6">
                      <input type="hidden" name="category" value="bronze" />
                      <SubmitButton pendingLabel="Opening secure payment…">Pay {fee}</SubmitButton>
                    </ActionForm>
                    <p className="mt-5">
                      <Link href="/dashboard" className="link">Open your Member-Dashboard</Link>
                    </p>
                  </>
                )}
              </>
            ) : (
              <>
                <h2 className="text-2xl">Register for Bronze</h2>
                <p className="mt-2 text-neutral-700">Create your account, then pay {fee} through our secure checkout. Your email and password are how you sign in afterwards.</p>
                <ActionForm action={registerBronzeAction} className="mt-6 grid gap-5">
                  <Field label="Full name" name="name" required autoComplete="name" maxLength={120} />
                  <Field label="Email address" name="email" type="email" required autoComplete="email" />
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Phone number" name="phone" type="tel" required autoComplete="tel" inputMode="tel" placeholder="024 000 0000" />
                    <Field label="Username" name="username" autoComplete="username" hint="You can sign in with this or your email." maxLength={30} />
                  </div>
                  <PasswordField label="Password" name="password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." />
                  <PasswordField label="Confirm password" name="confirmPassword" autoComplete="new-password" />
                  <CheckField name="smsConsent">I agree to receive SMS copies of Foundation messages and renewal reminders on this number. This is optional and I can withdraw it at any time in my dashboard.</CheckField>
                  <CheckField name="acknowledge" required>
                    I understand that membership does not guarantee a scholarship or training place. <span className="text-coral-dark" aria-hidden="true">*</span>
                  </CheckField>
                  <div className="flex flex-wrap items-center gap-4">
                    <SubmitButton pendingLabel="Creating your account…">Register for Bronze</SubmitButton>
                    <Link href="/login" className="link">Member login</Link>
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
