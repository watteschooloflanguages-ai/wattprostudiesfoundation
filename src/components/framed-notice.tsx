"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** True when this page is being displayed inside a page that belongs to a different website. */
function insideAnotherWebsite(): boolean {
  if (window.self === window.top) return false;
  try {
    return window.top!.location.host !== window.location.host;
  } catch {
    return true; // The browser refuses to say, which only happens when the outer page is another website.
  }
}

/**
 * Browsers do not keep the session cookie while a site is shown inside another website's page. A
 * visitor who signs in or registers there sees their dashboard once, then is sent back to the login
 * page on their next click. This says so beforehand, and offers the way out.
 * It never appears when the site is opened normally.
 */
export function FramedNotice() {
  const framed = useSyncExternalStore(subscribe, insideAnotherWebsite, () => false);
  const pathname = usePathname();
  if (!framed) return null;
  return (
    <p data-framed-notice role="note" className="bg-gold px-4 py-2 text-center text-[0.875rem] font-semibold text-charcoal">
      You are viewing this website inside another page, where you may not stay signed in.{" "}
      <a href={pathname} target="_blank" rel="noopener" className="underline underline-offset-2">
        Open it in its own tab
      </a>{" "}
      to sign in or register.
    </p>
  );
}
