"use client";
import { useEffect } from "react";
import type { Question, QuestionMedia as Media } from "@/lib/game/types";

/** Warms the browser cache with a match's pictures so each one shows instantly. */
export function usePreloadMedia(questions: Question[]) {
  useEffect(() => {
    for (const q of questions) {
      if (q.media?.kind === "image") {
        const img = new Image();
        img.src = q.media.src;
      }
    }
  }, [questions]);
}

/**
 * The picture for a Picture Quiz or emoji question. Alt text stays neutral so
 * screen readers and image tooltips don't give the answer away.
 */
export function QuestionMedia({ media }: { media: Media }) {
  if (media.kind === "emoji") {
    return (
      <div className="select-none text-6xl leading-tight tracking-wider sm:text-7xl" aria-label="Emoji puzzle">
        {media.text}
      </div>
    );
  }
  if (media.style === "flag") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={media.src}
        alt="Flag to identify"
        draggable={false}
        className="h-28 w-auto rounded-md shadow-lg ring-1 ring-black/30 sm:h-36"
      />
    );
  }
  if (media.style === "logo") {
    return (
      <div className="grid size-32 place-items-center rounded-3xl p-5 shadow-lg sm:size-36" style={{ background: media.bg ?? "#fff" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={media.src} alt="Logo to identify" draggable={false} className="size-full object-contain" />
      </div>
    );
  }
  return (
    <figure className="w-full">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={media.src}
        alt="Place to identify"
        draggable={false}
        className="mx-auto aspect-[4/3] max-h-48 w-full rounded-2xl object-cover shadow-lg sm:max-h-56"
      />
      {media.credit && (
        <figcaption className="mt-1 truncate text-[10px] text-white/40" title={media.credit}>
          📷 {media.credit}
        </figcaption>
      )}
    </figure>
  );
}
