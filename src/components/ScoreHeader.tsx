"use client";
import { motion } from "framer-motion";
import { MAX_MATCH_SCORE } from "@/lib/game/scoring";
import { titleForLevel } from "@/lib/game/levels";
import type { PlayerInfo } from "@/lib/game/types";
import { Avatar } from "./Avatar";
import { AnimatedNumber } from "./AnimatedNumber";

interface Side {
  player?: PlayerInfo;
  score: number;
  answered: boolean;
}

function PlayerPanel({ side, topicId, color, align }: { side: Side; topicId: string; color: string; align: "left" | "right" }) {
  const level = side.player?.levels?.[topicId] ?? 1;
  const right = align === "right";
  return (
    <div className={`flex min-w-0 flex-1 flex-col gap-2 ${right ? "items-end" : "items-start"}`}>
      <div className={`flex min-w-0 items-center gap-2 ${right ? "flex-row-reverse" : ""}`}>
        <div className="relative">
          <Avatar player={side.player} color={color} size={40} />
          {side.answered && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className={`absolute -bottom-1 ${right ? "-left-1" : "-right-1"} grid size-5 place-items-center rounded-full bg-white text-[11px] font-black text-ink`}
              aria-label="answered"
            >
              ✓
            </motion.span>
          )}
        </div>
        <div className={`min-w-0 ${right ? "text-right" : ""}`}>
          <div className="truncate text-sm font-extrabold leading-tight">{side.player?.name ?? "Waiting…"}</div>
          <div className="truncate text-[11px] font-semibold text-white/60">
            Lv {level} · {titleForLevel(level)}
          </div>
        </div>
      </div>
      <div className={`flex w-full items-center gap-2 ${right ? "flex-row-reverse" : ""}`}>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/10">
          <motion.div
            className={`h-full rounded-full ${right ? "ml-auto" : ""}`}
            style={{ background: color }}
            initial={false}
            animate={{ width: `${Math.max(2, (side.score / MAX_MATCH_SCORE) * 100)}%` }}
            transition={{ type: "spring", stiffness: 120, damping: 18 }}
          />
        </div>
        <div className="w-9 text-center text-xl font-black tabular-nums" style={{ color }}>
          <AnimatedNumber value={side.score} />
        </div>
      </div>
    </div>
  );
}

export function ScoreHeader({ me, opp, topicId }: { me: Side; opp: Side; topicId: string }) {
  return (
    <div className="flex items-start gap-3 rounded-3xl bg-panel/80 p-3 ring-1 ring-white/10 backdrop-blur">
      <PlayerPanel side={me} topicId={topicId} color="var(--color-me)" align="left" />
      <PlayerPanel side={opp} topicId={topicId} color="var(--color-opp)" align="right" />
    </div>
  );
}
