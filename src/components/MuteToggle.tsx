"use client";
import { setMuted, unlockAudio, useMuted } from "@/lib/sound";

export function MuteToggle() {
  const muted = useMuted();
  return (
    <button
      type="button"
      onClick={() => {
        setMuted(!muted);
        if (muted) unlockAudio();
      }}
      aria-label={muted ? "Unmute sounds" : "Mute sounds"}
      aria-pressed={muted}
      className="grid size-10 place-items-center rounded-full bg-white/10 text-lg transition hover:bg-white/20 active:scale-95"
    >
      {muted ? "🔇" : "🔊"}
    </button>
  );
}
