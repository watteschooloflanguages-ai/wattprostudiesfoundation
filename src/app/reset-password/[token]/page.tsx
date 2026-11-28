import Link from "next/link";
import { ActionForm, PasswordField, SubmitButton } from "@/components/forms";
import { Notice, PageHero } from "@/components/site-chrome";
import { resetPasswordAction } from "@/lib/actions/auth";
import { getSettings } from "@/lib/auth";
import { findValidToken } from "@/lib/services";

export const metadata = { title: "Choose a password", robots: { index: false } };

export default async function ResetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await getSettings();
  const found = await findValidToken(token);
  const invite = found?.purpose === "invite";

  return (
    <>
      <PageHero title={invite ? "Set up your account" : "Choose a new password"} kicker="Your account" />
      <section className="section bg-sand">
        <div className="container-page max-w-xl">
          <div className="card">
            {!found ? (
              <>
                <h2 className="text-2xl">This link is no longer valid</h2>
                <p className="mt-3 leading-relaxed text-neutral-700">Links work once and expire for your security. Request a new one to continue.</p>
                <Link href="/forgot-password" className="btn btn-primary mt-6">Request a new link</Link>
              </>
            ) : (
              <>
                <h2 className="text-2xl">{invite ? `Welcome, ${found.name}` : "Choose a new password"}</h2>
                <p className="mt-3 leading-relaxed text-neutral-700">
                  {invite ? "You have been enrolled as a beneficiary member. Choose a password that only you know. " : ""}
                  You will sign in with <strong>{found.email}</strong> and this password.
                </p>
                {invite && (
                  <div className="mt-4">
                    <Notice tone="warning">Enrolment does not guarantee a scholarship or training place.</Notice>
                  </div>
                )}
                <ActionForm action={resetPasswordAction} className="mt-6 grid gap-5">
                  <input type="hidden" name="token" value={token} />
                  <PasswordField label="New password" name="password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." />
                  <PasswordField label="Confirm new password" name="confirmPassword" autoComplete="new-password" />
                  <div>
                    <SubmitButton pendingLabel="Saving…">Save password</SubmitButton>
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
