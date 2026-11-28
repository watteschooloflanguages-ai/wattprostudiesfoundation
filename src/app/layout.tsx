import type { Metadata } from "next";
import { Caveat, Plus_Jakarta_Sans, Quicksand } from "next/font/google";
import type { ReactNode } from "react";
import { NavProgress } from "@/components/nav-progress";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const quicksand = Quicksand({ subsets: ["latin"], variable: "--font-quicksand", display: "swap" });
const caveat = Caveat({ subsets: ["latin"], variable: "--font-caveat", display: "swap", weight: ["600"] });

// Every page shows the signed-in state in the header, so nothing is statically prerendered.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Nana Bene I Foundation | Learning today. Building tomorrow.", template: "%s | Nana Bene I Foundation" },
  description: "Widening access to education, technology skills, training and opportunity in Ghana, especially for girls, young people, persons with disabilities and other underserved learners.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GH" className={`${jakarta.variable} ${quicksand.variable} ${caveat.variable}`}>
      <body className="flex min-h-screen flex-col antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-white focus:px-5 focus:py-3 focus:font-bold focus:text-charcoal focus:shadow-lg">
          Skip to main content
        </a>
        <NavProgress />
        <SiteHeader />
        {/* tabIndex lets the "Skip to main content" link move keyboard focus here in every browser. */}
        <main id="main" tabIndex={-1} className="flex-1 focus:outline-none focus-visible:outline-none">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
