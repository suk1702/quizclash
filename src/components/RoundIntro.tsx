"use client";
import { motion } from "framer-motion";
import type { Topic } from "@/lib/data/topics";
import { TOTAL_ROUNDS } from "@/lib/game/types";

export function RoundIntro({
  round,
  topic,
  night,
  sudden,
}: {
  round: number;
  topic: Topic;
  night?: { set: number; sets: number };
  /** Names of the tied players, during sudden death. */
  sudden?: string[];
}) {
  const isDouble = round === TOTAL_ROUNDS - 1;
  if (sudden) {
    return (
      <motion.div
        key={`sudden-${round}`}
        className="fixed inset-0 z-30 grid place-items-center bg-ink/85 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <motion.div
          className="flex flex-col items-center gap-3 px-6 text-center"
          initial={{ scale: 0.6, y: 20 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 18 }}
        >
          <div className="text-5xl">⚡</div>
          <div className="text-sm font-bold uppercase tracking-[0.3em] text-white/60">It&apos;s a tie!</div>
          <motion.div
            className="bg-gradient-to-r from-amber-300 via-yellow-200 to-orange-400 bg-clip-text text-5xl font-black text-transparent"
            animate={{ scale: [1, 1.06, 1] }}
            transition={{ repeat: Infinity, duration: 0.8 }}
          >
            SUDDEN DEATH
          </motion.div>
          <div className="rounded-full bg-amber-400/20 px-4 py-1 text-sm font-bold text-amber-200">
            {sudden.join(" vs ")} · fastest correct answer wins
          </div>
        </motion.div>
      </motion.div>
    );
  }
  return (
    <motion.div
      key={round}
      className="fixed inset-0 z-30 grid place-items-center bg-ink/85 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        className="flex flex-col items-center gap-3 text-center"
        initial={{ scale: 0.6, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
      >
        <div className="text-5xl">{topic.emoji}</div>
        {night && (
          <div className="rounded-full bg-white/10 px-3 py-1 text-xs font-black uppercase tracking-widest text-white/70">
            Round {night.set + 1} of {night.sets} · {topic.name}
          </div>
        )}
        <div className="text-sm font-bold uppercase tracking-[0.3em] text-white/60">
          {isDouble ? (night ? "Last question" : "Final round") : night ? `Question ${round + 1} of ${TOTAL_ROUNDS}` : `Round ${round + 1} of ${TOTAL_ROUNDS}`}
        </div>
        {isDouble ? (
          <motion.div
            className="bg-gradient-to-r from-amber-300 via-yellow-200 to-orange-400 bg-clip-text text-5xl font-black text-transparent"
            animate={{ scale: [1, 1.08, 1] }}
            transition={{ repeat: Infinity, duration: 0.8 }}
          >
            DOUBLE POINTS
          </motion.div>
        ) : (
          <div className="text-6xl font-black">{night ? `Q${round + 1}` : `Round ${round + 1}`}</div>
        )}
        {isDouble && <div className="rounded-full bg-amber-400/20 px-4 py-1 text-sm font-bold text-amber-200">Up to 40 points!</div>}
      </motion.div>
    </motion.div>
  );
}
