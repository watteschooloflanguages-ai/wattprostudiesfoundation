"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  MapPin,
  Mail,
  Menu,
  X,
  LogIn,
  LogOut,
  Heart,
  LayoutDashboard,
} from "lucide-react";

interface SiteHeaderProps {
  headerAddress: string;
  contactEmail: string;
  user: { fullName: string; email: string; role: string } | null;
  csrfToken: string | null;
  dashboardLinks: Array<{ label: string; href: string }>;
}

// Fixed primary navigation order per Section 3 (NOT database-reordered; no duplicate Donate link)
const PRIMARY_NAV = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about-us" },
  { label: "Training Partner", href: "/training-partner" },
  { label: "Application", href: "/application" },
  { label: "Join Membership", href: "/join-membership" },
  { label: "Contact Us", href: "/contact-us" },
] as const;

export function SiteHeader({
  headerAddress,
  contactEmail,
  user,
  csrfToken,
  dashboardLinks,
}: SiteHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: csrfToken ? { "x-csrf-token": csrfToken } : {},
      });
      setMobileOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-neutral-200/90 shadow-xs">
      {/* Top Info Bar */}
      <div className="bg-charcoal text-neutral-200 text-xs sm:text-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-gold shrink-0" aria-hidden="true" />
              <span>{headerAddress}</span>
            </span>
            <a
              href={`mailto:${contactEmail}`}
              className="inline-flex items-center gap-1.5 hover:text-gold transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-gold shrink-0" aria-hidden="true" />
              <span>{contactEmail}</span>
            </a>
          </div>

          <div className="hidden md:flex items-center gap-3">
            {!user ? (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-white hover:text-gold font-medium transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Member Login</span>
              </Link>
            ) : (
              <div className="flex items-center gap-3">
                {dashboardLinks.map((d) => (
                  <Link
                    key={d.href}
                    href={d.href}
                    className={`inline-flex items-center gap-1 font-medium transition-colors ${
                      pathname.startsWith(d.href)
                        ? "text-gold"
                        : "text-white hover:text-gold"
                    }`}
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{d.label}</span>
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={signingOut}
                  className="inline-flex items-center gap-1 text-neutral-300 hover:text-coral transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{signingOut ? "Signing out..." : "Sign out"}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Header Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20 gap-4">
          <Link
            href="/"
            className="flex items-center gap-3 shrink-0 group"
            aria-label="Nana Bene I Foundation Home"
          >
            <img
              src="/assets/images/header-logo.svg"
              alt="Nana Bene I IT Foundation emblem"
              className="h-14 w-auto object-contain"
            />
            <div className="hidden sm:block leading-tight">
              <span className="block font-heading text-base font-bold text-charcoal group-hover:text-coral transition-colors">
                Nana Bene I Foundation
              </span>
              <span className="block text-xs text-neutral-600">
                Learning today. Building tomorrow.
              </span>
            </div>
          </Link>

          {/* Fixed Primary Navigation */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
            {PRIMARY_NAV.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    isActive
                      ? "text-coral bg-coral/8"
                      : "text-charcoal hover:text-coral hover:bg-neutral-100"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right CTA & Mobile Menu Toggle */}
          <div className="flex items-center gap-2.5">
            {!user && (
              <Link
                href="/login"
                className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-300 text-xs sm:text-sm font-semibold text-charcoal hover:border-coral hover:text-coral transition-colors"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>Member Login</span>
              </Link>
            )}

            <Link
              href="/donate"
              className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-xl bg-coral hover:bg-coral-dark text-white text-sm font-bold shadow-sm transition-colors"
            >
              <Heart className="w-4 h-4" aria-hidden="true" />
              <span>Donate Now</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              className="lg:hidden p-2 rounded-xl border border-neutral-200 text-charcoal hover:bg-neutral-100 cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-neutral-200 bg-white px-4 py-4 space-y-2 shadow-lg">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            {PRIMARY_NAV.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                    isActive
                      ? "bg-coral/10 text-coral"
                      : "text-charcoal hover:bg-neutral-100"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-neutral-200 flex flex-col gap-2">
            {!user ? (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-charcoal text-white text-sm font-semibold"
              >
                <LogIn className="w-4 h-4" />
                <span>Member Login</span>
              </Link>
            ) : (
              <>
                <p className="px-2 text-xs text-neutral-500">
                  Signed in as <strong className="text-charcoal">{user.fullName}</strong>
                </p>
                {dashboardLinks.map((d) => (
                  <Link
                    key={d.href}
                    href={d.href}
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-plum/10 text-plum font-semibold text-sm"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>{d.label}</span>
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={signingOut}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-neutral-300 text-sm font-semibold text-charcoal hover:bg-neutral-100 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{signingOut ? "Signing out..." : "Sign out"}</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
