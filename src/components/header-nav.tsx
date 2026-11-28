"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { logoutAction } from "@/lib/actions/auth";
import { PRIMARY_NAV } from "@/lib/content";

type Props = { donateText: string; signedIn: boolean; dashboardLinks: { label: string; href: string }[] };

/**
 * The primary menu is the fixed PRIMARY_NAV list. Donate is deliberately NOT in that list:
 * it appears exactly once, as the separate button rendered below.
 */
export function HeaderNav({ donateText, signedIn, dashboardLinks }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  // Escape closes the phone menu and puts keyboard focus back on the button that opened it.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  const account = signedIn ? (
    <>
      {dashboardLinks.map((l) => (
        <Link key={l.href} href={l.href} onClick={close} aria-current={pathname === l.href ? "page" : undefined} className="btn-sm-outline">
          {l.label}
        </Link>
      ))}
      <form action={logoutAction}>
        <button type="submit" className="min-h-10 rounded-full px-3 py-2 text-sm font-bold text-charcoal underline underline-offset-4 hover:text-coral-dark">
          Sign out
        </button>
      </form>
    </>
  ) : (
    <Link href="/login" onClick={close} className="btn-sm-outline">
      Member Login
    </Link>
  );

  return (
    <>
      <nav aria-label="Primary" className="hidden xl:block">
        <ul className="flex items-center gap-1">
          {PRIMARY_NAV.map((item) => (
            <li key={item.href}>
              <Link href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined} className="whitespace-nowrap rounded-full px-2.5 py-2 text-[0.9375rem] font-semibold text-charcoal hover:bg-blush aria-[current=page]:bg-blush aria-[current=page]:text-coral-dark">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex items-center gap-2">
        {/* Wide screens: signed-out visitors get Member Login here; signed-in links sit in the top bar. */}
        {!signedIn && (
          <Link href="/login" className="btn-sm-outline hidden whitespace-nowrap xl:inline-flex">
            Member Login
          </Link>
        )}
        <Link href="/donate" onClick={close} className="btn btn-primary min-h-11! whitespace-nowrap px-5! py-2!">
          {donateText}
        </Link>
        <button ref={menuButton} type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="mobile-menu" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-charcoal text-charcoal xl:hidden">
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M5 5l14 14M19 5L5 19" /> : <path d="M3 6h18M3 12h18M3 18h18" />}
          </svg>
        </button>
      </div>

      {/* Tapping anywhere outside the open menu closes it. */}
      {open && <div aria-hidden="true" onClick={close} className="absolute inset-x-0 top-full h-screen bg-charcoal/40 xl:hidden" />}
      {open && (
        <div id="mobile-menu" className="absolute inset-x-0 top-full max-h-[calc(100vh-8rem)] overflow-y-auto border-t border-neutral-200 bg-white shadow-xl xl:hidden">
          <nav aria-label="Primary (mobile)" className="container-page py-4">
            <ul className="grid gap-1">
              {PRIMARY_NAV.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} onClick={close} aria-current={isCurrent(item.href) ? "page" : undefined} className="block rounded-xl px-4 py-3 text-lg font-semibold text-charcoal hover:bg-blush aria-[current=page]:bg-blush aria-[current=page]:text-coral-dark">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-neutral-200 pt-4">{account}</div>
          </nav>
        </div>
      )}
    </>
  );
}
