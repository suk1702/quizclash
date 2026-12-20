"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getTopic } from "@/lib/data/topics";
import { levelProgress, titleForLevel, unlockedTitles } from "@/lib/game/levels";
import { outcomeFor, playerStats, xpForMatch } from "@/lib/game/scoring";
import type { MatchSession, MatchState } from "@/lib/game/session";
import { duelRecord } from "@/lib/game/record";
import { saveRecord } from "@/lib/history";
import { recordMatch, type TopicProgress } from "@/lib/progress";
import { markSeen } from "@/lib/seen";
import { sfx } from "@/lib/sound";
import { getSupabase } from "@/lib/supabase";
import { Avatar } from "./Avatar";
import { BadgeToasts } from "./BadgeToasts";
import { AnimatedNumber } from "./AnimatedNumber";

/** Match ids already credited, so re-renders never award XP twice. */
const credited = new Set<string>();

function saveMatchHistory(s: MatchState, code: string | undefined, myScore: number, oppScore: number) {
  const sb = getSupabase();
  const me = s.players.find((p) => p.id === s.selfId);
  const opp = s.players.find((p) => p.id !== s.selfId);
  if (!sb || !me?.uid || s.role !== "host") return;
  void sb
    .from("matches")
    .insert({
      room_code: code ?? "BOT",
      topic_id: s.topicId,
      host_id: me.uid,
      guest_id: opp?.uid ?? null,
      guest_name: opp?.name ?? null,
      host_score: myScore,
      guest_score: oppScore,
      vs_bot: Boolean(opp?.isBot),
      forfeit: Boolean(s.forfeitBy),
    })
    .then(({ error }) => error && console.warn("[quizclash] match save failed", error.message));
}

const fmtMs = (ms: number | null) => (ms === null ? "—" : `${(ms / 1000).toFixed(2)}s`);

export function Results({ session, s, code, mode }: { session: MatchSession; s: MatchState; code?: string; mode: "bot" | "friend" }) {
  const topic = getTopic(s.topicId);
  const me = s.players.find((p) => p.id === s.selfId);
  const opp = s.players.find((p) => p.id !== s.selfId);
  const mine = useMemo(() => playerStats(s.selfId, s.history, s.questions), [s.selfId, s.history, s.questions]);
  const theirs = useMemo(() => (opp ? playerStats(opp.id, s.history, s.questions) : null), [opp, s.history, s.questions]);
  const forfeit = Boolean(opp && s.forfeitBy === opp.id);
  const suddenWin = s.sudden?.winner ? (s.sudden.winner === s.selfId ? "me" : "them") : null;
  const outcome = outcomeFor(mine.score, theirs?.score ?? 0, forfeit, suddenWin);
  const xp = xpForMatch(mine, outcome);
  const [progress, setProgress] = useState<{ before: TopicProgress; after: TopicProgress } | null>(null);
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    if (!s.matchId) return;
    const key = `${s.matchId}:${s.selfId}`;
    if (credited.has(key)) return;
    credited.add(key);
    setProgress(recordMatch(s.topicId, xp, outcome === "win", me?.uid ?? null));
    markSeen(
      s.topicId,
      s.questions.slice(0, s.history.length).map((q) => q.id),
      me?.uid ?? null,
    );
    saveMatchHistory(s, code, mine.score, theirs?.score ?? 0);
    saveRecord(duelRecord(s), me?.uid ?? null);
    if (outcome === "win") sfx.win();
    else if (outcome === "loss") sfx.lose();
    else sfx.correct();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.matchId]);

  useEffect(() => setAsked(false), [s.matchId]);

  const before = progress ? levelProgress(progress.before.xp) : null;
  const after = progress ? levelProgress(progress.after.xp) : null;
  const leveledUp = before && after && after.level > before.level;
  const newTitles = before && after ? unlockedTitles(before.level, after.level) : [];

  const headline = outcome === "win" ? "You win!" : outcome === "loss" ? "You lose" : "It's a draw!";
  const headColor =
    outcome === "win" ? "from-emerald-300 to-cyan-300" : outcome === "loss" ? "from-rose-300 to-orange-300" : "from-amber-200 to-yellow-300";

  return (
    <div className="flex flex-1 flex-col gap-4">
      <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 200, damping: 14 }} className="pt-2 text-center">
        <div className="text-5xl">{outcome === "win" ? "🏆" : outcome === "loss" ? "😵" : "🤝"}</div>
        <h1 className={`bg-gradient-to-r ${headColor} bg-clip-text text-5xl font-black text-transparent`}>{headline}</h1>
        <div className="mt-1 text-sm font-bold text-white/60">
          {topic.emoji} {topic.name}
          {forfeit && ` · ${opp?.name} left the match`}
          {suddenWin && ` · ${suddenWin === "me" ? "won" : "lost"} on sudden death`}
          {s.sudden && !s.sudden.winner && " · still tied after sudden death"}
        </div>
      </motion.div>

      <div className="flex items-center gap-3 rounded-3xl bg-panel p-4 ring-1 ring-white/10">
        <div className="flex flex-1 flex-col items-center gap-1">
          <Avatar player={me} color="var(--color-me)" size={52} />
          <div className="max-w-full truncate text-sm font-bold">{me?.name}</div>
          <div className="text-4xl font-black text-me">
            <AnimatedNumber value={mine.score} duration={1} />
          </div>
        </div>
        <div className="text-xl font-black text-white/30">VS</div>
        <div className="flex flex-1 flex-col items-center gap-1">
          <Avatar player={opp} color="var(--color-opp)" size={52} />
          <div className="max-w-full truncate text-sm font-bold">{opp?.name ?? "Opponent"}</div>
          <div className="text-4xl font-black text-opp">
            <AnimatedNumber value={theirs?.score ?? 0} duration={1} />
          </div>
        </div>
      </div>

      <BadgeToasts gameKey={s.matchId ?? ""} />

      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Accuracy", `${mine.accuracy}%`, `${mine.correct}/${mine.answered} correct`],
          ["Fastest", fmtMs(mine.fastestMs), "correct answer"],
          ["XP gained", `+${xp}`, outcome === "win" ? "incl. +100 win" : outcome === "draw" ? "incl. +50 draw" : "keep going!"],
        ].map(([label, value, sub], i) => (
          <motion.div
            key={label}
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 + i * 0.1 }}
            className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/50">{label}</div>
            <div className="text-2xl font-black">{value}</div>
            <div className="text-[10px] font-semibold text-white/40">{sub}</div>
          </motion.div>
        ))}
      </div>

      {theirs && (
        <div className="text-center text-xs font-semibold text-white/50">
          {opp?.name}: {theirs.accuracy}% accuracy · fastest {fmtMs(theirs.fastestMs)}
        </div>
      )}

      {after && before && (
        <div className="rounded-3xl bg-panel p-4 ring-1 ring-white/10">
          <div className="flex items-baseline justify-between">
            <div className="font-black">
              Level {after.level} · <span className="text-violet-300">{titleForLevel(after.level)}</span>
            </div>
            <div className="text-xs font-bold text-white/50">
              {after.xpIntoLevel}/{after.xpForNext} XP
            </div>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/10">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-400"
              initial={{ width: `${(leveledUp ? 0 : before.fraction) * 100}%` }}
              animate={{ width: `${after.fraction * 100}%` }}
              transition={{ duration: 1.2, delay: 0.6, ease: "easeOut" }}
            />
          </div>
          {leveledUp && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 1.2, type: "spring" }}
              className="mt-3 rounded-2xl bg-gradient-to-r from-violet-500/30 to-fuchsia-500/30 p-3 text-center"
            >
              <div className="text-lg font-black">⬆️ LEVEL UP!</div>
              {newTitles.length > 0 && (
                <div className="text-sm font-bold text-fuchsia-200">New title unlocked: “{newTitles[newTitles.length - 1]}”</div>
              )}
            </motion.div>
          )}
        </div>
      )}

      <div className="mt-auto grid gap-2">
        {mode === "bot" || session.isHost ? (
          <button
            disabled={s.peerLeft || forfeit}
            onClick={() => session.requestRematch()}
            className="rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 py-4 text-lg font-black text-ink shadow-lg transition active:scale-[0.98] disabled:opacity-40"
          >
            {s.peerLeft || forfeit ? "Opponent left" : s.rematchRequested ? `${opp?.name} wants a rematch! Play again` : "Play again"}
          </button>
        ) : (
          <button
            disabled={asked || s.peerLeft || forfeit}
            onClick={() => {
              setAsked(true);
              session.requestRematch();
            }}
            className="rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 py-4 text-lg font-black text-ink shadow-lg transition active:scale-[0.98] disabled:opacity-40"
          >
            {s.peerLeft || forfeit ? "Host left" : asked ? "Rematch requested…" : "Ask for a rematch"}
          </button>
        )}
        <Link href="/" className="rounded-2xl bg-white/10 py-4 text-center text-lg font-black transition hover:bg-white/15">
          Home
        </Link>
      </div>
    </div>
  );
}
