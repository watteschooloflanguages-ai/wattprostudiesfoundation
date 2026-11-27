import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { PageHeaderBanner } from "@/components/PageHeaderBanner";
import { ContactForm } from "@/components/ContactForm";
import { getSiteSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Contact Us",
  description:
    "Reach the Nana Bene I Foundation team for membership, applications, partnerships, and learner support in Ghana.",
};

const QUICK_LINKS = [
  { label: "Join Membership", href: "/join-membership" },
  { label: "Scholarship & Training Application", href: "/application" },
  { label: "Make a Donation", href: "/donate" },
  { label: "Affiliate Directory", href: "/affiliate-directory" },
  { label: "Frequently Asked Questions", href: "/faqs" },
  { label: "Member Login", href: "/login" },
  { label: "Password Reset", href: "/forgot-password" },
];

export default async function ContactUsPage() {
  const settings = await getSiteSettings();
  const waDigits = String(settings.whatsappNumber || "").replace(/[^\d]/g, "");

  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Get in Touch"
        title="Reach the Foundation team for membership, applications, partnerships and support."
        breadcrumbLabel="Contact Us"
      />

      <section className="py-14 sm:py-16 bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Contact Details & Quick Links */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-3xl bg-white border border-neutral-200 p-7 shadow-xs space-y-5">
              <h2 className="font-heading text-2xl font-bold text-charcoal">
                Foundation Contact Details
              </h2>

              <ul className="space-y-4 text-sm text-neutral-700">
                <li className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-coral/10 text-coral flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase text-neutral-500">Email</p>
                    <a
                      href={`mailto:${settings.contactEmail}`}
                      className="font-semibold text-charcoal hover:text-coral break-all"
                    >
                      {settings.contactEmail}
                    </a>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-plum/10 text-plum flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase text-neutral-500">Phone</p>
                    <a
                      href={`tel:${settings.contactPhone.replace(/\s+/g, "")}`}
                      className="font-semibold text-charcoal hover:text-coral"
                    >
                      {settings.contactPhone}
                    </a>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gold/25 text-charcoal flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase text-neutral-500">Address</p>
                    <p className="font-medium text-charcoal">{settings.contactAddress}</p>
                  </div>
                </li>
              </ul>

              <a
                href={`https://wa.me/${waDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#25D366] hover:bg-[#1fb858] text-white font-bold text-sm shadow-xs transition-colors"
              >
                <MessageCircle className="w-4 h-4 fill-current" />
                <span>Message Us on WhatsApp (+{waDigits})</span>
              </a>
            </div>

            <div className="rounded-3xl bg-white border border-neutral-200 p-7 shadow-xs space-y-3">
              <h3 className="font-heading text-lg font-bold text-charcoal">
                Helpful Foundation Links
              </h3>
              <ul className="space-y-2 text-sm">
                {QUICK_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="text-plum hover:text-coral font-semibold transition-colors"
                    >
                      → {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Contact Form */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-white border border-neutral-200 p-7 sm:p-9 shadow-sm space-y-6">
              <div>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
                  Send Us a Message
                </h2>
                <p className="mt-1.5 text-sm text-neutral-600">
                  Signed-in members can also message the Foundation administration team
                  directly inside their{" "}
                  <Link href="/dashboard/member" className="font-bold text-coral hover:underline">
                    Member-Dashboard inbox
                  </Link>
                  .
                </p>
              </div>
              <ContactForm />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
