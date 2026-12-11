"use client";
import { motion } from "framer-motion";
import { playerColor } from "@/lib/colors";
import type { Standing } from "@/lib/game/night";
import { titleForLevel } from "@/lib/game/levels";
import type { PlayerInfo } from "@/lib/game/types";
import { Avatar } from "./Avatar";
import { AnimatedNumber } from "./AnimatedNumber";

const MEDALS = ["🥇", "🥈", "🥉"];

/** Compact live leaderboard for quiz nights (replaces the two score bars). */
export function Leaderboard({
  rows,
  players,
  selfId,
  topicId,
  answered,
  left,
}: {
  rows: Standing[];
  players: PlayerInfo[];
  selfId: string;
  topicId?: string;
  answered?: Record<string, boolean>;
  left: string[];
}) {
  const wide = rows.length > 3;
  return (
    <div className={`grid gap-1.5 rounded-3xl bg-panel/80 p-2 ring-1 ring-white/10 backdrop-blur ${wide ? "grid-cols-2" : ""}`}>
      {rows.map((r) => {
        const me = r.player.id === selfId;
        const color = playerColor(players, r.player.id, selfId);
        const gone = left.includes(r.player.id);
        const level = topicId ? (r.player.levels?.[topicId] ?? 1) : null;
        return (
          <motion.div
            layout
            key={r.player.id}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className={`flex min-w-0 items-center gap-2 rounded-2xl px-2 py-1.5 ${me ? "bg-sky-400/15 ring-1 ring-sky-300/40" : "bg-white/5"} ${gone ? "opacity-40" : ""}`}
          >
            <div className="w-5 shrink-0 text-center text-xs font-black text-white/50">{MEDALS[r.rank] ?? r.rank + 1}</div>
            <div className="relative">
              <Avatar player={r.player} color={color} size={26} />
              {answered?.[r.player.id] && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute -bottom-1 -right-1 grid size-3.5 place-items-center rounded-full bg-white text-[8px] font-black text-ink"
                  aria-label="answered"
                >
                  ✓
                </motion.span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-extrabold leading-tight">
                {me ? "You" : r.player.name}
                {gone && " (left)"}
              </div>
              {level !== null && !wide && (
                <div className="truncate text-[10px] font-semibold text-white/50">
                  Lv {level} · {titleForLevel(level)}
                </div>
              )}
            </div>
            <div className="text-sm font-black tabular-nums" style={{ color }}>
              <AnimatedNumber value={r.total} />
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
