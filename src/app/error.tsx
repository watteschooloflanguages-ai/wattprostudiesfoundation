"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition } from "react";

/** Shown inside the normal header and footer when a page fails to load on the server. */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  return (
    <section className="section bg-sand">
      <div className="container-page max-w-2xl">
        <div className="card" role="alert">
          <p className="kicker">Something went wrong</p>
          <h1 className="mt-3 text-3xl">We could not load this page</h1>
          <p className="mt-4 leading-relaxed text-neutral-700">This is a problem on our side, not something you did. Please try again in a moment.</p>
          <p className="mt-3 leading-relaxed text-neutral-700">If you were making a payment, check your Member-Dashboard or your email before paying again.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                startTransition(() => {
                  router.refresh();
                  reset();
                })
              }
            >
              Try again
            </button>
            <Link href="/" className="btn btn-outline">
              Back to home
            </Link>
            <Link href="/contact" className="btn btn-outline">
              Contact Us
            </Link>
          </div>
          {error.digest && <p className="mt-6 text-sm text-neutral-600">If you contact us about this, quote reference {error.digest}.</p>}
        </div>
      </div>
    </section>
  );
}
