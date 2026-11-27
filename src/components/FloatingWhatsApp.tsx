import { MessageCircle } from "lucide-react";

export function FloatingWhatsApp({ whatsappNumber }: { whatsappNumber: string }) {
  const digits = String(whatsappNumber || "").replace(/[^\d]/g, "") || "233201255448";
  const url = `https://wa.me/${digits}?text=${encodeURIComponent(
    "Hello Nana Bene I Foundation, I would like to learn more about your programmes and membership."
  )}`;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contact Nana Bene I Foundation on WhatsApp"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#25D366] hover:bg-[#1fb858] text-white px-4 py-3 shadow-lg hover:shadow-xl transition-all focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-charcoal"
    >
      <MessageCircle className="w-5 h-5 fill-current" aria-hidden="true" />
      <span className="hidden sm:inline text-sm font-bold">WhatsApp Us</span>
    </a>
  );
}
