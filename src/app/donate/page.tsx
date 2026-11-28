import { ActionForm, Field, SubmitButton } from "@/components/forms";
import { CheckList, Notice, PageHero } from "@/components/site-chrome";
import { donateAction } from "@/lib/actions/public";
import { getSettings } from "@/lib/auth";
import { formatGhs, toPesewas } from "@/lib/rules";
import { paystackConfigured } from "@/lib/settings";

export const metadata = { title: "Donate" };

export default async function DonatePage() {
  const settings = await getSettings();
  const min = formatGhs(toPesewas(settings.donation_min) ?? 100);
  const max = formatGhs(toPesewas(settings.donation_max) ?? 100000000);

  return (
    <>
      <PageHero title="Help widen access to digital learning, practical training and opportunity for Ghanaian learners." kicker="Donate" />
      <section className="section bg-sand">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <h2 className="h-section mt-0">Your gift supports learning</h2>
            <p className="copy mt-5">Donations support technology learning and training for underserved learners in Ghana, especially girls, young people and persons with disabilities.</p>
            <div className="mt-7">
              <CheckList items={["Donations are recorded separately from membership fees.", "Payment is handled by Paystack. We never see or store your card or mobile money details.", "You will see a clear pending, success or failed result, and a receipt is emailed once payment is verified."]} />
            </div>
            <p className="mt-7 text-neutral-700">A donation is a gift. It is not a membership payment and does not reserve a scholarship or training place for anyone.</p>
          </div>

          <div className="card">
            <h2 className="text-2xl">Make a donation</h2>
            {!paystackConfigured() && (
              <div className="mt-4">
                <Notice tone="warning">Online payment has not been switched on for this site yet. You can still see how the donation journey works, but no money will be taken.</Notice>
              </div>
            )}
            <ActionForm action={donateAction} className="mt-6 grid gap-6">
              <Field label="Your name" name="donorName" autoComplete="name" maxLength={120} />
              <Field label="Email address" name="email" type="email" required autoComplete="email" hint="We send your receipt here." />
              <Field label="Donation amount (GHS)" name="amount" required inputMode="decimal" placeholder="50.00" hint={`Minimum ${min}, maximum ${max}.`} />
              <div>
                <SubmitButton pendingLabel="Opening secure payment…">Continue to secure payment</SubmitButton>
              </div>
            </ActionForm>
          </div>
        </div>
      </section>
    </>
  );
}
