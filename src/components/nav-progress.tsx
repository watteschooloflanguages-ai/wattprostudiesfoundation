"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

const address = (pathname: string, search: string) => pathname + (search ? `?${search}` : "");

/**
 * A thin bar across the top of the screen from the moment a link is tapped until the next page
 * appears. On a slow connection the next page can take seconds; without this the site looks frozen
 * and people tap again.
 */
function Bar() {
  const here = address(usePathname(), useSearchParams().toString());
  const [leaving, setLeaving] = useState<string | null>(null);
  // Hide as soon as the address changes (the new page, or wherever a redirect led).
  const [shownFor, setShownFor] = useState(here);
  if (shownFor !== here) {
    setShownFor(here);
    setLeaving(null);
  }

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const to = new URL(link.href, window.location.href);
      const from = address(window.location.pathname, new URLSearchParams(window.location.search).toString());
      // Only for moves to a different page on this site ("#section" jumps and outside links are instant or leave the site).
      if (to.origin !== window.location.origin || address(to.pathname, to.searchParams.toString()) === from) return;
      setLeaving(from);
      clearTimeout(timer);
      timer = setTimeout(() => setLeaving(null), 20000);
    };
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      clearTimeout(timer);
    };
  }, []);

  if (leaving !== here) return null;
  return (
    <div data-nav-progress role="progressbar" aria-label="Loading the next page" className="fixed inset-x-0 top-0 z-[70] h-1 animate-[nav-progress-in_0.15s_0.1s_backwards] overflow-hidden bg-gold/50">
      <div className="h-full w-1/3 animate-[nav-progress-slide_1.1s_ease-in-out_infinite] bg-coral" />
    </div>
  );
}

export function NavProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
