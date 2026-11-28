import Image from "next/image";
import { IMG } from "@/assets/images";
import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/lib/actions/auth";
import { getCurrentUser, getSettings, signInWorksInFrames } from "@/lib/auth";
import { CONTACT, SITE_NAME, TAGLINE } from "@/lib/content";
import { dashboardLinksFor } from "@/lib/rules";
import { isDemoMode, whatsappLink } from "@/lib/settings";
import { FramedNotice } from "./framed-notice";
import { HeaderNav } from "./header-nav";

export function Icon({ name, className = "h-5 w-5" }: { name: "pin" | "mail" | "phone" | "check" | "arrow" | "external" | "whatsapp"; className?: string }) {
  const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true" {...stroke}>
      {name === "pin" && (<><path d="M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></>)}
      {name === "mail" && (<><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></>)}
      {name === "phone" && <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2Z" />}
      {name === "check" && <path d="m5 12.5 4.5 4.5L19 7.5" />}
      {name === "arrow" && <path d="M5 12h14m-6-6 6 6-6 6" />}
      {name === "external" && <path d="M14 4h6v6m0-6-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />}
      {name === "whatsapp" && (<><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Z" /><path fill="currentColor" stroke="none" d="M9.4 7.6 8.2 8.8c-.2 2.9 3.8 7 7 7l1.2-1.200a.6.6 0 0 0 0-.900l-1.5-1.200a.6.6 0 0 0-.8 0l-.7.700c-1-.5-1.8-1.3-2.3-2.300l.7-.700a.6.6 0 0 0 0-.800L10.3 7.600a.6.6 0 0 0-.9 0Z" /></>)}
    </svg>
  );
}

export async function SiteHeader() {
  const [user, settings, framesOk] = await Promise.all([getCurrentUser(), getSettings(), signInWorksInFrames()]);
  const links = user ? dashboardLinksFor(user) : [];
  return (
    // display:contents lets each bar stick independently: on phones only the navigation bar stays pinned.
    <header className="contents">
      {isDemoMode() && (
        <p className="bg-gold px-4 py-1.5 text-center text-[0.8125rem] font-semibold text-charcoal">
          Demo preview: sample accounts are switched on.{" "}
          {!user && <Link href="/login" className="underline underline-offset-2">Sign-in details are on the Member Login page.</Link>} Not for real use.
        </p>
      )}
      {!framesOk && <FramedNotice />}
      <div className="on-dark z-40 bg-charcoal text-white xl:sticky xl:top-0">
        <div className="container-page flex flex-col gap-x-6 gap-y-1 py-2 text-[0.8125rem] sm:flex-row sm:items-center sm:justify-between xl:h-10 xl:py-0">
          <p className="flex items-center gap-2">
            <Icon name="pin" className="h-4 w-4 text-gold" />
            <span className="xl:whitespace-nowrap">{CONTACT.headerAddress}</span>
          </p>
          <div className="flex items-center gap-x-4">
            <a href={`mailto:${CONTACT.email}`} className="flex min-h-8 items-center gap-2 font-semibold hover:text-gold xl:whitespace-nowrap">
              <Icon name="mail" className="h-4 w-4 text-gold" />
              {CONTACT.email}
            </a>
            {/* Signed-in links for wide screens. On smaller screens the same links are in the menu. */}
            {user && (
              <div className="hidden items-center gap-2 xl:flex">
                {links.map((l) => (
                  <Link key={l.href} href={l.href} className="whitespace-nowrap rounded-full border border-white/70 px-2.5 py-1 text-xs font-bold hover:bg-white hover:text-charcoal">
                    {l.label}
                  </Link>
                ))}
                <form action={logoutAction}>
                  <button type="submit" className="whitespace-nowrap px-1.5 py-1 text-xs font-bold underline underline-offset-4 hover:text-gold">
                    Sign out
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
      <div data-nav-bar className="sticky top-0 z-40 border-b border-neutral-200 bg-white xl:top-10">
        <div className="container-page flex items-center justify-between gap-4 py-2">
          <Link href="/" className="flex shrink-0 items-center gap-3" aria-label={`${SITE_NAME} home`}>
            <Image src={IMG.headerLogo} alt="Nana Bene I IT Foundation logo" sizes="64px" priority className="h-16 w-16" />
          </Link>
          <HeaderNav donateText={settings.donate_button_text} signedIn={!!user} dashboardLinks={links} />
        </div>
      </div>
    </header>
  );
}

/** Only pages that really exist are linked. Fundraising Campaign and Gallery have no content yet, so they are omitted. */
const EXPLORE = [
  { label: "Frequently Asked Questions", href: "/faqs" },
  { label: "Our Volunteers", href: "/volunteer" },
  { label: "Bronze Membership Registration", href: "/membership/bronze" },
  { label: "Affiliate Registration", href: "/membership/affiliate" },
  { label: "Partnership Opportunity", href: "/partnership" },
  { label: "Beneficiary Registration", href: "/membership/beneficiary" },
  { label: "Member Account", href: "/dashboard" },
  { label: "Affiliate Directory", href: "/affiliates" },
  { label: "Terms of Use", href: "/terms" },
  { label: "Privacy Policy", href: "/privacy" },
];

export async function SiteFooter() {
  const settings = await getSettings();
  return (
    <>
      <footer className="on-dark bg-charcoal text-neutral-200">
        <div className="container-page grid gap-10 py-14 md:grid-cols-[1.3fr_1fr_1fr]">
          <div>
            <span className="inline-block rounded-2xl bg-white p-2">
              <Image src={IMG.headerLogo} alt="Nana Bene I IT Foundation logo" sizes="96px" className="h-24 w-24" />
            </span>
            <p className="mt-5 max-w-sm leading-relaxed">Opening pathways to digital learning, technology skills and opportunity for Ghanaian youth, girls and persons with disabilities.</p>
          </div>
          <nav aria-label="Explore">
            <h2 className="text-lg text-white">Explore</h2>
            <ul className="mt-4 grid gap-2.5">
              {EXPLORE.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-gold hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <h2 className="text-lg text-white">Contact</h2>
            <ul className="mt-4 grid gap-3">
              <li className="flex gap-3"><Icon name="mail" className="mt-0.5 h-5 w-5 text-gold" /><a className="break-all hover:text-gold" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></li>
              <li className="flex gap-3"><Icon name="phone" className="mt-0.5 h-5 w-5 text-gold" /><a className="hover:text-gold" href={CONTACT.phoneHref}>{CONTACT.phone}</a></li>
              <li className="flex gap-3"><Icon name="pin" className="mt-0.5 h-5 w-5 text-gold" /><span>{CONTACT.fullAddress}</span></li>
            </ul>
            <Link href="/contact" className="link mt-5 inline-flex items-center gap-2">
              Get in touch <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </div>
        </div>
        <div className="border-t border-white/15">
          <div className="container-page flex flex-col gap-2 py-5 pr-24 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} {SITE_NAME}.</p>
            <p className="font-accent text-2xl text-gold">{TAGLINE}</p>
          </div>
        </div>
      </footer>
      <a href={whatsappLink(settings)} target="_blank" rel="noopener noreferrer" aria-label="Chat with the Foundation on WhatsApp (opens in a new tab)" className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-[#128c4b] text-white shadow-lg ring-4 ring-white transition-transform hover:scale-105">
        <Icon name="whatsapp" className="h-8 w-8" />
      </a>
    </>
  );
}

/** Interior-page banner. The photograph is decorative here, so it has empty alt text and sits under a dark overlay. */
export function PageHero({ title, kicker, children, breadcrumbs = [] }: { title: string; kicker?: string; children?: ReactNode; breadcrumbs?: readonly { label: string; href: string }[] }) {
  return (
    <section className="on-dark relative isolate overflow-hidden bg-charcoal text-white">
      <Image src={IMG.pageHeaderBackground} alt="" fill priority sizes="100vw" className="-z-10 object-cover object-center" />
      <div className="absolute inset-0 -z-10 bg-charcoal/80" />
      <div className="container-page py-16 sm:py-20">
        <nav aria-label="Breadcrumb" className="mb-5 text-sm text-neutral-200">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <li><Link href="/" className="underline decoration-white/50 underline-offset-4 hover:text-gold">Home</Link></li>
            {breadcrumbs.map((item) => (
              <li key={item.href} className="flex items-center gap-2">
                <span aria-hidden="true">/</span>
                <Link href={item.href} className="underline decoration-white/50 underline-offset-4 hover:text-gold">{item.label}</Link>
              </li>
            ))}
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-white">{title}</li>
          </ol>
        </nav>
        {kicker && <p className="kicker">{kicker}</p>}
        <h1 className="mt-3 max-w-4xl text-3xl sm:text-4xl lg:text-[2.75rem]">{title}</h1>
        {children && <div className="mt-5 max-w-2xl text-lg leading-relaxed text-neutral-100">{children}</div>}
      </div>
    </section>
  );
}

const BADGE: Record<string, string> = {
  active: "bg-green-100 text-green-900",
  success: "bg-green-100 text-green-900",
  approved: "bg-green-100 text-green-900",
  confirmed: "bg-green-100 text-green-900",
  accepted: "bg-green-100 text-green-900",
  sent: "bg-green-100 text-green-900",
  pending: "bg-amber-100 text-amber-900",
  reviewing: "bg-amber-100 text-amber-900",
  submitted: "bg-sky-100 text-sky-900",
  expired: "bg-neutral-200 text-neutral-800",
  cancelled: "bg-neutral-200 text-neutral-800",
  not_configured: "bg-neutral-200 text-neutral-800",
  failed: "bg-red-100 text-red-900",
  rejected: "bg-red-100 text-red-900",
  suspended: "bg-red-100 text-red-900",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${BADGE[status] ?? "bg-neutral-200 text-neutral-800"}`}>{label ?? status.replace(/_/g, " ")}</span>;
}

export function Notice({ tone = "info", children }: { tone?: "info" | "success" | "warning"; children: ReactNode }) {
  const tones = { info: "border-plum bg-[#f6eef8]", success: "border-green-700 bg-green-50", warning: "border-gold bg-amber-50" };
  return <div className={`rounded-2xl border-l-4 px-5 py-4 leading-relaxed text-charcoal ${tones[tone]}`}>{children}</div>;
}

export function CheckList({ items, className = "" }: { items: readonly string[]; className?: string }) {
  return (
    <ul className={`grid gap-3 ${className}`}>
      {items.map((item) => (
        <li key={item} className="flex gap-3 leading-relaxed">
          <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-blush text-coral-dark"><Icon name="check" className="h-4 w-4" /></span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function ExternalButton({ href, children, className = "btn btn-outline" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <Icon name="external" className="h-4 w-4" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
