import { Notice, PageHero } from "@/components/site-chrome";
import { getSettings } from "@/lib/auth";
import { CONTACT } from "@/lib/content";
import { policyText } from "@/lib/settings";

export const metadata = { title: "Terms of Use" };

export default async function TermsPage() {
  const settings = await getSettings();
  const sections: [string, string][] = [
    ["Separate processes", "Membership, scholarship and training applications, and learning-platform access are separate processes. Paying for membership or submitting an application does not guarantee a scholarship or training place."],
    ["Membership", `Memberships run for one year. ${policyText(settings)} The fee shown at checkout is the fee charged. A membership becomes active only after payment has been verified with the payment provider, or when the Foundation grants a complimentary or sponsored membership.`],
    ["Affiliates and beneficiaries", "Affiliate applications are reviewed and may be approved or declined. Only approved affiliates with an active membership may enrol beneficiaries, and they are responsible for enrolling only eligible learners who have agreed to be enrolled."],
    ["Learning platforms", "Learning platforms are operated by independent providers. Course availability, prices, promotions, certificates and how long access lasts are controlled by each provider and may change. Access to one platform does not include access to another."],
    ["Volunteering", "Volunteer applications are reviewed, and submitting one does not automatically guarantee appointment. Successful applicants are required to comply with the Foundation's Volunteer Recruitment Policy, Code of Conduct, safeguarding requirements and other applicable policies. Volunteers introduce people and organisations to the Foundation; they do not collect membership fees or donations, which are paid only through this website. Volunteering is separate from membership and from scholarship applications, and does not give membership, a scholarship or a training place."],
    ["Donations", "Donations are gifts that support technology learning and training. They are recorded separately from membership fees and do not buy membership or a place on a programme."],
    ["Your account", "Keep your password private. Tell the Foundation promptly if you think someone else has used your account."],
    ["Cancellation and refunds", `Contact the Foundation at ${CONTACT.email} to ask about cancelling a membership. Refund terms are to be confirmed by the Foundation.`],
  ];
  return (
    <>
      <PageHero title="Terms of Use" kicker="Using this website" />
      <section className="section">
        <div className="container-page max-w-3xl">
          <Notice tone="warning">These terms summarise how this website works. They are a working draft for the Foundation to review and approve, with legal advice where needed, before launch.</Notice>
          {sections.map(([title, text]) => (
            <div key={title} className="mt-10">
              <h2 className="text-2xl">{title}</h2>
              <p className="mt-3 leading-relaxed text-neutral-800">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
