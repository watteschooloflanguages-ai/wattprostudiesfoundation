import Link from "next/link";
import { ExternalButton, Icon, PageHero } from "@/components/site-chrome";
import { getSettings } from "@/lib/auth";
import { CONTACT } from "@/lib/content";
import { whatsappLink } from "@/lib/settings";

export const metadata = { title: "Contact Us" };

const LINKS = [
  { href: "/membership", label: "Membership", text: "Bronze, Affiliate and Beneficiary membership." },
  { href: "/application", label: "Applications", text: "Apply for scholarship and training opportunities." },
  { href: "/donate", label: "Donations", text: "Support technology learning and training." },
  { href: "/volunteer", label: "Volunteering", text: "Apply to serve in your community." },
  { href: "/partnership", label: "Partnership Opportunity", text: "Propose a collaboration with the Foundation." },
  { href: "/affiliates", label: "Affiliate Directory", text: "Approved organisations that chose to be listed." },
  { href: "/faqs", label: "FAQs", text: "Answers to common questions." },
  { href: "/login", label: "Member Login", text: "Sign in to your dashboard." },
  { href: "/forgot-password", label: "Password reset", text: "Choose a new password." },
];

export default async function ContactPage() {
  const settings = await getSettings();
  return (
    <>
      <PageHero title="Reach the Foundation team for membership, applications, partnerships and support." kicker="Contact Us" />
      <section className="section bg-sand">
        <div className="container-page grid gap-8 lg:grid-cols-2">
          <div className="card">
            <h2 className="text-2xl">Contact details</h2>
            <ul className="mt-6 grid gap-5 text-lg">
              <li className="flex gap-4">
                <Icon name="mail" className="mt-1 h-6 w-6 text-coral-dark" />
                <div>
                  <p className="text-sm font-bold uppercase tracking-wide text-neutral-600">Email</p>
                  <a className="link break-all" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
                </div>
              </li>
              <li className="flex gap-4">
                <Icon name="phone" className="mt-1 h-6 w-6 text-coral-dark" />
                <div>
                  <p className="text-sm font-bold uppercase tracking-wide text-neutral-600">Phone</p>
                  <a className="link" href={CONTACT.phoneHref}>{CONTACT.phone}</a>
                </div>
              </li>
              <li className="flex gap-4">
                <Icon name="pin" className="mt-1 h-6 w-6 text-coral-dark" />
                <div>
                  <p className="text-sm font-bold uppercase tracking-wide text-neutral-600">Address</p>
                  <p>{CONTACT.fullAddress}</p>
                </div>
              </li>
            </ul>
            <ExternalButton href={whatsappLink(settings)} className="btn mt-8 bg-[#0f7a41] text-white hover:bg-charcoal">
              <Icon name="whatsapp" className="h-6 w-6" /> Chat on WhatsApp
            </ExternalButton>
            <p className="mt-5 text-neutral-700">
              Already a member? Sign in and use <strong>Message the Foundation</strong> in your Member-Dashboard so your message is kept with your account.
            </p>
          </div>

          <div>
            <h2 className="text-2xl">Find what you need</h2>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="group block h-full rounded-2xl bg-white p-5 ring-1 ring-black/10 hover:ring-2 hover:ring-plum">
                    <span className="flex items-center justify-between gap-2 font-heading text-lg font-bold text-charcoal group-hover:text-plum">
                      {l.label} <Icon name="arrow" className="h-4 w-4" />
                    </span>
                    <span className="mt-1 block text-neutral-700">{l.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
