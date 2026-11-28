import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, CheckField, Field, PasswordField, SubmitButton } from "@/components/forms";
import { Notice, PageHero } from "@/components/site-chrome";
import { loginAction } from "@/lib/actions/auth";
import { getCurrentUser } from "@/lib/auth";
import { DEMO_ACCOUNTS } from "@/lib/bootstrap";
import { safeNextPath } from "@/lib/rules";
import { demoPassword, isDemoMode } from "@/lib/settings";

export const metadata = { title: "Member Login" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; notice?: string }> }) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next) ?? "";
  const user = await getCurrentUser();
  if (user) redirect(user.role === "admin" ? "/admin" : next && !next.startsWith("/admin") ? next : "/dashboard");

  return (
    <>
      <PageHero title="Member Login" kicker="Your account" />
      <section className="section bg-sand">
        <div className="container-page grid max-w-5xl gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="card">
            {sp.notice === "password-set" && (
              <div className="mb-5">
                <Notice tone="success">Your password has been saved. Sign in with it below.</Notice>
              </div>
            )}
            {next && (
              <div className="mb-5">
                <Notice>Please sign in to continue. You will be taken back to the page you asked for.</Notice>
              </div>
            )}
            <h2 className="text-2xl">Sign in</h2>
            <ActionForm action={loginAction} className="mt-6 grid gap-5">
              <input type="hidden" name="next" value={next} />
              <Field label="Email or username" name="identifier" required autoComplete="username" />
              <PasswordField label="Password" name="password" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CheckField name="remember">Remember me on this device for 30 days</CheckField>
                <Link href="/forgot-password" className="link">Forgot your password?</Link>
              </div>
              <div>
                <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
              </div>
            </ActionForm>
          </div>

          <div className="grid content-start gap-5">
            <div className="card">
              <h2 className="text-xl">New here?</h2>
              <p className="mt-2 leading-relaxed text-neutral-700">Individuals can register for Bronze membership. Organisations can apply to become affiliates.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/membership/bronze" className="btn-sm">Register for Bronze</Link>
                <Link href="/membership/affiliate" className="btn-sm-outline">Affiliate registration</Link>
                <Link href="/partnership" className="btn-sm-outline">Partnership proposal</Link>
              </div>
            </div>
            <div className="card">
              <h2 className="text-xl">Enrolled by an organisation?</h2>
              <p className="mt-2 leading-relaxed text-neutral-700">Use the one-time link in your invitation email to choose your password. If the link has expired, use “Forgot your password” to get a new one.</p>
            </div>
            {isDemoMode() && (
              <div className="card border-2 border-dashed border-plum">
                <h2 className="text-xl">Demo accounts</h2>
                <p className="mt-2 text-sm text-neutral-700">This preview runs in demo mode. These sample accounts all use the password <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono">{demoPassword()}</code>. Demo mode must be off before launch (see the README).</p>
                <ul className="mt-3 grid gap-1.5 text-sm">
                  {DEMO_ACCOUNTS.map((a) => (
                    <li key={a.email}>
                      <span className="font-semibold">{a.role}:</span> <code className="font-mono">{a.email}</code>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
