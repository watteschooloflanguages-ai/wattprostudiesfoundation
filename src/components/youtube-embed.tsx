"use client";

import { useState } from "react";

/**
 * Privacy-conscious embed: nothing is requested from YouTube until the visitor presses play,
 * and then the cookie-less youtube-nocookie.com player is used. The "Watch on YouTube" link
 * is always present, so the page never depends on the embed loading.
 */
export function YouTubeEmbed({ id, title }: { id: string; title: string }) {
  const [playing, setPlaying] = useState(false);
  const watchUrl = `https://www.youtube.com/watch?v=${id}`;
  return (
    <figure className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-black/10">
      <div className="relative aspect-video bg-charcoal">
        {playing ? (
          <iframe className="absolute inset-0 h-full w-full" src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={title} loading="lazy" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} className="on-dark group absolute inset-0 grid h-full w-full place-items-center bg-[radial-gradient(circle_at_30%_20%,#6c3477_0%,#212226_70%)] text-white">
            <span className="flex flex-col items-center gap-4 px-6 text-center">
              <span className="grid h-20 w-20 place-items-center rounded-full bg-coral shadow-lg transition-transform group-hover:scale-105">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M8 5.5v13l11-6.5L8 5.5Z" />
                </svg>
              </span>
              <span className="font-heading text-xl font-bold">Play video</span>
              <span className="max-w-xs text-sm text-neutral-200">The video loads from YouTube only when you press play.</span>
            </span>
            <span className="sr-only">: {title}</span>
          </button>
        )}
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 text-[0.95rem]">
        <span className="text-neutral-700">Video not loading?</span>
        <a href={watchUrl} target="_blank" rel="noopener noreferrer" className="link">
          Watch on YouTube<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </figcaption>
    </figure>
  );
}
