import Link from "next/link";
import { ActionForm, Field, SubmitButton } from "@/components/forms";
import { PageHero } from "@/components/site-chrome";
import { forgotPasswordAction } from "@/lib/actions/auth";

export const metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <PageHero title="Reset your password" kicker="Your account" />
      <section className="section bg-sand">
        <div className="container-page max-w-xl">
          <div className="card">
            <h2 className="text-2xl">Request a new password link</h2>
            <p className="mt-3 leading-relaxed text-neutral-700">Enter the email address or username on your account. We will email a one-time link to choose a new password. We never send passwords by email or SMS.</p>
            <ActionForm action={forgotPasswordAction} className="mt-6 grid gap-5" resetOnSuccess>
              <Field label="Email or username" name="identifier" required autoComplete="username" />
              <div className="flex flex-wrap items-center gap-4">
                <SubmitButton pendingLabel="Sending…">Send reset link</SubmitButton>
                <Link href="/login" className="link">Back to Member Login</Link>
              </div>
            </ActionForm>
          </div>
        </div>
      </section>
    </>
  );
}
