import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Notice, PageHero, StatusBadge } from "@/components/site-chrome";
import { simulatePaymentAction } from "@/lib/actions/member";
import { getSettings } from "@/lib/auth";
import { formatGhs } from "@/lib/rules";
import { getPaymentView, refreshByReference } from "@/lib/services";
import { isDemoMode, paystackConfigured } from "@/lib/settings";

export const metadata = { title: "Payment status", robots: { index: false } };

export default async function PaymentStatusPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  await getSettings();
  if (!/^(MEM|DON)-[A-Z0-9-]{10,60}$/.test(reference)) notFound();
  // The result always comes from a server-to-server check with Paystack, never from the browser's return.
  await refreshByReference(reference);
  const view = await getPaymentView(reference);
  if (!view) notFound();
  const donation = view.kind === "donation";
  const live = paystackConfigured();

  return (
    <>
      <PageHero title="Payment status" kicker={view.label} />
      <section className="section bg-sand">
        <div className="container-page max-w-2xl">
          <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl">
                {view.status === "success" ? (donation ? "Thank you. Your donation was received." : "Payment verified.") : view.status === "failed" ? "This payment did not go through." : "Payment pending."}
              </h2>
              <StatusBadge status={view.status} />
            </div>
            <dl className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-sand p-4">
                <dt className="text-sm font-semibold text-neutral-600">Amount</dt>
                <dd className="text-xl font-bold">{formatGhs(view.amountPesewas)}</dd>
              </div>
              <div className="rounded-2xl bg-sand p-4">
                <dt className="text-sm font-semibold text-neutral-600">Reference</dt>
                <dd className="break-all font-mono text-sm">{reference}</dd>
              </div>
            </dl>

            <div className="mt-6 grid gap-4" role="status">
              {view.status === "success" && (
                <Notice tone="success">
                  {donation
                    ? "Your donation has been verified with the payment provider and recorded as a donation, separately from membership fees. A receipt has been sent to your email address where email delivery is available."
                    : "Your payment has been verified with the payment provider and the membership is now active. Membership does not guarantee a scholarship or training place."}
                </Notice>
              )}
              {view.status === "failed" && <Notice tone="warning">{view.note ?? "The payment provider reported that this payment failed."} No membership or donation has been recorded as paid. You can try again.</Notice>}
              {view.status === "pending" &&
                (live ? (
                  <Notice>We have not received confirmation from the payment provider yet. If you completed payment, this usually updates within a minute. This page checks again each time it loads. If you closed the payment window, nothing has been charged.</Notice>
                ) : (
                  <Notice tone="warning">Online payment has not been switched on for this site (no Paystack key is configured), so this payment stays pending and no money has been taken.</Notice>
                ))}
            </div>

            {view.status === "pending" && !live && isDemoMode() && (
              <div className="mt-6 rounded-2xl border-2 border-dashed border-plum p-5">
                <h3 className="text-lg">Demo mode only</h3>
                <p className="mt-1 text-sm text-neutral-700">Simulate the provider&apos;s answer to preview the success and failure states. This control does not exist when Paystack is configured or demo mode is off.</p>
                <ActionForm action={simulatePaymentAction} className="mt-4 flex flex-wrap gap-3" messageBelow>
                  <input type="hidden" name="reference" value={reference} />
                  <SubmitButton className="btn-sm" name="outcome" value="success">Simulate successful payment</SubmitButton>
                  <SubmitButton className="btn-sm-outline" name="outcome" value="failed">Simulate failed payment</SubmitButton>
                </ActionForm>
              </div>
            )}

            <div className="mt-8 flex flex-wrap gap-3">
              {view.status === "pending" && live && <Link href={`/payment/${reference}`} className="btn btn-primary">Check again</Link>}
              {donation ? (
                <>
                  {view.status !== "success" && <Link href="/donate" className="btn btn-outline">Try again</Link>}
                  <Link href="/" className="btn btn-outline">Back to home</Link>
                </>
              ) : (
                <Link href="/dashboard" className="btn btn-outline">Go to Member-Dashboard</Link>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
