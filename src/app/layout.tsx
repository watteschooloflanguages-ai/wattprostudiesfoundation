import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Plus_Jakarta_Sans, Quicksand, Caveat } from "next/font/google";
import "./globals.css";
import { ensureDatabaseSeeded } from "@/db/seed";
import { getSiteSettings } from "@/lib/settings";
import { getCurrentSession, getDashboardLinksForUser } from "@/lib/auth";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { FloatingWhatsApp } from "@/components/FloatingWhatsApp";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const quicksand = Quicksand({
  subsets: ["latin"],
  variable: "--font-quicksand",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-caveat",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Nana Bene I Foundation — Learning today. Building tomorrow.",
    template: "%s | Nana Bene I Foundation",
  },
  description:
    "Widening access to digital education, technology skills, practical training, and opportunity in Ghana for girls, young people, persons with disabilities, and underserved learners.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: ReactNode }) {
  await ensureDatabaseSeeded();
  const [settings, session] = await Promise.all([
    getSiteSettings(),
    getCurrentSession(),
  ]);

  const dashboardLinks = getDashboardLinksForUser(session?.user ?? null);

  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${quicksand.variable} ${caveat.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-white text-charcoal antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-coral focus:px-4 focus:py-2 focus:text-white focus:font-semibold"
        >
          Skip to main content
        </a>
        <SiteHeader
          headerAddress={settings.headerAddress}
          contactEmail={settings.contactEmail}
          user={
            session
              ? {
                  fullName: session.user.fullName,
                  email: session.user.email,
                  role: session.user.role,
                }
              : null
          }
          csrfToken={session?.csrfToken ?? null}
          dashboardLinks={dashboardLinks}
        />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <SiteFooter
          contactAddress={settings.contactAddress}
          contactEmail={settings.contactEmail}
          contactPhone={settings.contactPhone}
          whatsappNumber={settings.whatsappNumber}
        />
        <FloatingWhatsApp whatsappNumber={settings.whatsappNumber} />
      </body>
    </html>
  );
}
