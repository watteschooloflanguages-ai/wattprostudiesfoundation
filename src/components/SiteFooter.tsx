import Link from "next/link";
import { MapPin, Mail, Phone, ArrowRight } from "lucide-react";

interface SiteFooterProps {
  contactAddress: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
}

const EXPLORE_LINKS = [
  { label: "Fundraising Campaign", href: "/fundraising-campaign" },
  { label: "Frequently Asked Questions", href: "/faqs" },
  { label: "Our Volunteers", href: "/our-volunteers" },
  { label: "Gallery", href: "/gallery" },
  { label: "Bronze Membership Registration", href: "/membership/bronze" },
  { label: "Affiliate Registration", href: "/membership/affiliate" },
  { label: "Beneficiary Registration", href: "/membership/beneficiary" },
  { label: "Member Account", href: "/dashboard/member" },
  { label: "Affiliate Directory", href: "/affiliate-directory" },
  { label: "Terms of Use", href: "/terms-of-use" },
  { label: "Privacy Policy", href: "/privacy-policy" },
] as const;

export function SiteFooter({
  contactAddress,
  contactEmail,
  contactPhone,
  whatsappNumber,
}: SiteFooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-charcoal text-neutral-200 border-t-4 border-coral">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand Column — Uses compact Foundation header-logo.svg */}
          <div className="lg:col-span-4 space-y-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <div className="bg-white rounded-xl p-2 shadow-sm">
                <img
                  src="/assets/images/header-logo.svg"
                  alt="Nana Bene I IT Foundation logo"
                  className="h-12 w-auto object-contain"
                />
              </div>
              <div>
                <p className="font-heading text-lg font-bold text-white leading-tight">
                  Nana Bene I Foundation
                </p>
                <p className="font-accent text-xl text-gold leading-tight">
                  Learning today. Building tomorrow.
                </p>
              </div>
            </Link>
            <p className="text-sm leading-relaxed text-neutral-300">
              Opening pathways to digital learning, technology skills and opportunity for
              Ghanaian youth, girls and persons with disabilities.
            </p>
            <p className="text-xs leading-relaxed text-neutral-400">
              Membership, scholarship applications, and learning-platform access are
              separate processes. Paying for membership or submitting an application does
              not guarantee a scholarship or training place.
            </p>
          </div>

          {/* Explore Links */}
          <div className="lg:col-span-5">
            <h3 className="font-heading text-base font-bold text-white uppercase tracking-wider mb-4">
              Explore
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
              {EXPLORE_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-neutral-300 hover:text-gold transition-colors inline-flex items-center gap-1.5"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-coral shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Column */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="font-heading text-base font-bold text-white uppercase tracking-wider">
              Contact
            </h3>
            <ul className="space-y-3 text-sm text-neutral-300">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-gold shrink-0 mt-1" aria-hidden="true" />
                <span>{contactAddress}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-gold shrink-0" aria-hidden="true" />
                <a
                  href={`mailto:${contactEmail}`}
                  className="hover:text-gold transition-colors break-all"
                >
                  {contactEmail}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-gold shrink-0" aria-hidden="true" />
                <a
                  href={`tel:${String(contactPhone || "").replace(/\s+/g, "")}`}
                  className="hover:text-gold transition-colors"
                >
                  {contactPhone}
                </a>
              </li>
            </ul>
            <div className="pt-2 flex flex-wrap gap-2.5">
              <Link
                href="/contact-us"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-coral hover:bg-coral-dark text-white text-sm font-semibold transition-colors"
              >
                <span>Get in touch</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <a
                href={`https://wa.me/${String(whatsappNumber || "").replace(/[^\d]/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-600 hover:border-gold text-neutral-200 hover:text-gold text-sm font-semibold transition-colors"
              >
                WhatsApp
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-400">
          <p>© {year} Nana Bene I Foundation. All rights reserved.</p>
          <p className="font-semibold text-gold">Learning today. Building tomorrow.</p>
        </div>
      </div>
    </footer>
  );
}
