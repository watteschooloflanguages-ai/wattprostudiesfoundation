import Link from "next/link";
import { ChevronRight } from "lucide-react";

interface PageHeaderBannerProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  breadcrumbLabel?: string;
}

export function PageHeaderBanner({
  title,
  subtitle,
  eyebrow,
  breadcrumbLabel,
}: PageHeaderBannerProps) {
  return (
    <section className="relative overflow-hidden bg-charcoal text-white">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url('/assets/images/page-header-background.jpg')" }}
        role="img"
        aria-label="Portrait of three young learners"
      />
      <div
        className="absolute inset-0 bg-gradient-to-r from-charcoal/90 via-charcoal/80 to-plum/70"
        aria-hidden="true"
      />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <nav aria-label="Breadcrumb" className="mb-4 text-xs sm:text-sm text-neutral-300 flex items-center gap-1.5">
          <Link href="/" className="hover:text-gold transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
          <span className="text-gold font-semibold">{breadcrumbLabel || title}</span>
        </nav>

        {eyebrow && (
          <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-gold mb-2">
            {eyebrow}
          </p>
        )}
        <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold text-white max-w-4xl leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-4 text-base sm:text-lg text-neutral-200 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
}
