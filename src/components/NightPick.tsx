"use client";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { TOPICS, getTopic } from "@/lib/data/topics";
import { playerColor } from "@/lib/colors";
import { standings } from "@/lib/game/night";
import type { MatchSession, MatchState } from "@/lib/game/session";
import { sfx } from "@/lib/sound";
import { Avatar } from "./Avatar";
import { Leaderboard } from "./Leaderboard";

function useNow(intervalMs = 250) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const id = setInterval(() => setNow(performance.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Between quiz-night rounds: standings so far, then whoever's turn it is picks the next topic. */
export function NightPick({ session, s }: { session: MatchSession; s: MatchState }) {
  const now = useNow();
  const picker = s.players.find((p) => p.id === s.pickerId);
  const myTurn = s.pickerId === s.selfId;
  const secs = s.pickerId ? Math.max(0, Math.ceil((s.pickDeadline - now) / 1000)) : null;
  const played = new Set(s.results.map((r) => r.topicId));
  const rows = standings(s.players, s.results);
  const last = s.results[s.results.length - 1];
  const [chosen, setChosen] = useState<string | null>(null);

  useEffect(() => {
    setChosen(null);
    if (s.pickerId === s.selfId) sfx.roundStart();
  }, [s.set, s.pickerId, s.selfId]);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="text-center">
        <div className="text-xs font-bold uppercase tracking-widest text-white/50">Quiz night</div>
        <div className="text-2xl font-black">
          Round {s.set + 1} <span className="text-white/40">of {s.sets}</span>
        </div>
      </div>

      {s.results.length > 0 && (
        <div>
          <div className="mb-1.5 flex items-baseline justify-between text-xs font-bold uppercase tracking-widest text-white/50">
            <span>Standings</span>
            {last && (
              <span className="normal-case tracking-normal">
                after {getTopic(last.topicId).emoji} {getTopic(last.topicId).name}
              </span>
            )}
          </div>
          <Leaderboard rows={rows} players={s.players} selfId={s.selfId} left={s.left} />
        </div>
      )}

      <div className="rounded-3xl bg-panel p-4 ring-1 ring-white/10">
        {!picker ? (
          <div className="animate-pulse-soft py-6 text-center font-bold text-white/70">Getting the next round ready…</div>
        ) : myTurn ? (
          <>
            <div className="flex items-baseline justify-between">
              <div className="text-lg font-black">Your pick! 🎯</div>
              {secs !== null && <div className={`font-black tabular-nums ${secs <= 5 ? "text-rose-300" : "text-white/60"}`}>{secs}s</div>}
            </div>
            <p className="mb-3 text-xs font-semibold text-white/50">Choose the topic everyone plays this round.</p>
            <div className="grid grid-cols-2 gap-2">
              {TOPICS.map((t) => (
                <motion.button
                  key={t.id}
                  whileTap={{ scale: 0.96 }}
                  disabled={chosen !== null}
                  onClick={() => {
                    sfx.tap();
                    setChosen(t.id);
                    session.chooseTopic(t.id);
                  }}
                  className={`relative rounded-2xl bg-gradient-to-br ${t.gradient} p-3 text-left text-ink shadow transition disabled:opacity-60 ${
                    chosen === t.id ? "ring-4 ring-white" : ""
                  }`}
                >
                  <div className="text-2xl">{t.emoji}</div>
                  <div className="text-sm font-black leading-tight">{t.name}</div>
                  {played.has(t.id) && (
                    <div className="absolute right-2 top-2 rounded-full bg-ink/70 px-1.5 text-[9px] font-black uppercase text-white">played</div>
                  )}
                </motion.button>
              ))}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <motion.div animate={{ scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 1.2 }}>
              <Avatar player={picker} color={playerColor(s.players, picker.id, s.selfId)} size={64} />
            </motion.div>
            <div className="text-lg font-black">{picker.name} is picking the topic…</div>
            {secs !== null && <div className="text-sm font-bold text-white/50">{secs}s left</div>}
          </div>
        )}
      </div>
    </div>
  );
}
