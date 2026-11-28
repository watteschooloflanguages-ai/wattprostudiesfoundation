import { Notice, PageHero } from "@/components/site-chrome";
import { CONTACT } from "@/lib/content";

export const metadata = { title: "Privacy Policy" };

const SECTIONS: [string, string[]][] = [
  ["What this website collects", [
    "Account details: name, email address, phone number, optional username and a securely hashed password. We cannot read your password.",
    "Membership records: category, status, dates and payment references and amounts.",
    "Applications: the details you enter on the Application form, used to review your application.",
    "Affiliate organisations: organisation details and, if supplied, a logo.",
    "Partnership proposals: organisation type and name, website, contact person's name, title, email and phone, partnership purpose, collaboration preferences, location, beneficiary and membership estimates, training interests, proposed contributions and agreements, and your declaration.",
    "Volunteer applicants: date of birth, gender, nationality, home address, region, district and community, WhatsApp number, education and qualifications, occupation and work experience, areas of expertise, placement preferences, self-assessed digital skills, your reasons for applying, your typed signature, and the names, organisations and contact details of two referees. Volunteer applications are seen only by Foundation administrators.",
    "Messages between you and the Foundation on this website, and your learning-platform access requests.",
    "Donations: optional name, email address, amount and payment reference.",
  ]],
  ["How it is used", [
    "To run your account and membership, send renewal reminders and reply to your messages.",
    "To review scholarship, training, affiliate and partnership applications, and volunteer applications, and for volunteer administration and programme management. The Foundation may contact applicants about their proposals and may contact a volunteer applicant's referees.",
    "To arrange access to a learning platform you asked for. Only the details needed to create your account are passed to that provider.",
    "SMS is sent only if you have given consent, which you can withdraw in your Member-Dashboard.",
  ]],
  ["Payments", ["Payments are processed by Paystack. Card and mobile money details go directly to Paystack and are never stored on this website."]],
  ["Public information", ["An affiliate organisation is listed in the public Affiliate Directory only if it has opted in and is approved with an active membership. Individual members, beneficiaries and volunteers are never listed publicly."]],
  ["Cookies and video", ["This website uses one essential cookie to keep you signed in. Videos load from YouTube only when you press play, using YouTube's privacy-enhanced player."]],
  ["Your choices", [`To see, correct or ask for removal of your information, contact ${CONTACT.email} or message the Foundation from your Member-Dashboard.`]],
];

export default function PrivacyPage() {
  return (
    <>
      <PageHero title="Privacy Policy" kicker="How your information is handled" />
      <section className="section">
        <div className="container-page max-w-3xl">
          <Notice tone="warning">This page describes how this website handles information in practice. It is a working draft for the Foundation to review and approve, with legal advice where needed, before launch.</Notice>
          {SECTIONS.map(([title, items]) => (
            <div key={title} className="mt-10">
              <h2 className="text-2xl">{title}</h2>
              <ul className="mt-4 list-disc space-y-2 pl-6 leading-relaxed text-neutral-800">
                {items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
