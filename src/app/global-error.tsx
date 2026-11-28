"use client";

import "./globals.css";

/**
 * Last resort: shown when even the header cannot be built, for example when the database cannot be
 * reached. It therefore uses nothing that needs the database, the session or the site settings.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en-GH">
      <body className="grid min-h-screen place-items-center bg-sand p-6 antialiased">
        <main className="card max-w-xl" role="alert">
          <p className="kicker">Nana Bene I Foundation</p>
          <h1 className="mt-3 text-3xl">The website is temporarily unavailable</h1>
          <p className="mt-4 leading-relaxed text-neutral-700">We are having a technical problem and are working on it. Please try again in a few minutes. Nothing you did caused this.</p>
          <p className="mt-3 leading-relaxed text-neutral-700">If you were making a payment, please do not pay again until you have checked your email for a receipt.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            {/* A full reload on purpose: nothing on this screen can be trusted to still be working. */}
            <a href="" className="btn btn-primary">
              Try again
            </a>
            <a href="mailto:foundation@wattprostudies.com" className="btn btn-outline">
              Email the Foundation
            </a>
          </div>
          <p className="mt-6 text-sm text-neutral-600">
            Phone 024 323 9497{error.digest ? ` · Reference ${error.digest}` : ""}
          </p>
        </main>
      </body>
    </html>
  );
}
