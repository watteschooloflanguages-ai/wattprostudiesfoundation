import Link from "next/link";
import { Icon, PageHero } from "@/components/site-chrome";

export const metadata = { title: "Page not found" };

const LINKS = [
  { href: "/", label: "Home", text: "Start again from the homepage." },
  { href: "/membership", label: "Join Membership", text: "Bronze, Affiliate and Beneficiary membership." },
  { href: "/application", label: "Application", text: "Apply for scholarship and training opportunities." },
  { href: "/donate", label: "Donate", text: "Support technology learning and training." },
  { href: "/login", label: "Member Login", text: "Sign in to your dashboard." },
  { href: "/contact", label: "Contact Us", text: "Tell us what you were looking for." },
];

export default function NotFound() {
  return (
    <>
      <PageHero title="We cannot find that page" kicker="Page not found">
        <p>The address may have changed when the website was updated, or the link may be out of date.</p>
      </PageHero>
      <section className="section bg-sand">
        <div className="container-page">
          <h2 className="text-2xl">Where would you like to go?</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
      </section>
    </>
  );
}
