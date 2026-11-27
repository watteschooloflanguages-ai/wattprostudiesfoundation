"use client";

import { useState } from "react";
import { ExternalLink, Play } from "lucide-react";

interface YouTubeEmbedProps {
  videoId: string;
  title: string;
  caption?: string;
}

export function YouTubeEmbed({ videoId, title, caption }: YouTubeEmbedProps) {
  const [loaded, setLoaded] = useState(false);
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`;

  return (
    <div className="rounded-2xl overflow-hidden border border-neutral-200 bg-white shadow-sm flex flex-col">
      <div className="relative aspect-video bg-charcoal">
        {!loaded ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-charcoal via-charcoal/95 to-plum/85 text-white">
            <button
              type="button"
              onClick={() => setLoaded(true)}
              aria-label={`Play video: ${title}`}
              className="group inline-flex flex-col items-center gap-3 cursor-pointer"
            >
              <span className="w-16 h-16 rounded-full bg-coral group-hover:bg-coral-dark text-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                <Play className="w-7 h-7 fill-current ml-0.5" aria-hidden="true" />
              </span>
              <span className="font-heading text-lg font-bold text-white max-w-md">
                {title}
              </span>
              <span className="text-xs text-neutral-300">
                Click to load privacy-enhanced YouTube player
              </span>
            </button>
          </div>
        ) : (
          <iframe
            src={embedUrl}
            title={title}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        )}
      </div>
      <div className="p-4 flex flex-wrap items-center justify-between gap-2 bg-surface">
        <p className="text-sm font-semibold text-charcoal">{caption || title}</p>
        <a
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-coral hover:text-coral-dark transition-colors"
        >
          <span>Watch on YouTube</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
