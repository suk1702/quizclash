"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { takeNewBadges } from "@/lib/badges";
import type { BadgeStatus } from "@/lib/game/badges";
import { sfx } from "@/lib/sound";

/** Pops up badges unlocked by the game that just ended. `gameKey` changes once per game. */
export function BadgeToasts({ gameKey }: { gameKey: string }) {
  const [badges, setBadges] = useState<BadgeStatus[]>([]);
  useEffect(() => {
    // Wait for the results screen to save the game first.
    const id = setTimeout(() => {
      const fresh = takeNewBadges();
      if (fresh.length) {
        setBadges(fresh);
        sfx.power();
      }
    }, 900);
    return () => clearTimeout(id);
  }, [gameKey]);

  return (
    <AnimatePresence>
      {badges.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0 }}
          className="rounded-3xl bg-gradient-to-r from-amber-300/20 via-pink-400/20 to-violet-400/20 p-3 ring-1 ring-amber-200/40"
        >
          <div className="mb-1 text-center text-[11px] font-black uppercase tracking-widest text-amber-200">
            🎉 Badge{badges.length > 1 ? "s" : ""} unlocked
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {badges.map((b, i) => (
              <motion.div
                key={b.id}
                initial={{ scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.15 + i * 0.15, type: "spring", stiffness: 260, damping: 14 }}
                className="flex items-center gap-2 rounded-2xl bg-white/10 px-3 py-1.5"
              >
                <span className="text-2xl">{b.emoji}</span>
                <span className="text-left">
                  <span className="block text-sm font-black leading-tight">{b.name}</span>
                  <span className="block text-[10px] font-semibold text-white/60">{b.how}</span>
                </span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
