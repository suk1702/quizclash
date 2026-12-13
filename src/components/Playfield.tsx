"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { TAG_LABEL, getTopic } from "@/lib/data/topics";
import { playerColor } from "@/lib/colors";
import { standings } from "@/lib/game/night";
import type { MatchSession, MatchState } from "@/lib/game/session";
import { isDoubleRound, pointsFor, totalScore } from "@/lib/game/scoring";
import { QUESTION_MS, TOTAL_ROUNDS } from "@/lib/game/types";
import { sfx } from "@/lib/sound";
import { Avatar } from "./Avatar";
import { Leaderboard } from "./Leaderboard";
import { QuestionMedia, usePreloadMedia } from "./QuestionMedia";
import { RoundIntro } from "./RoundIntro";
import { ScoreHeader } from "./ScoreHeader";
import { TimerRing } from "./TimerRing";

function useNow(intervalMs = 100) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const id = setInterval(() => setNow(performance.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

const LETTERS = ["A", "B", "C", "D"];

export function Playfield({ session, s }: { session: MatchSession; s: MatchState }) {
  const now = useNow();
  const topic = getTopic(s.topicId);
  const night = s.mode === "night";
  const me = s.players.find((p) => p.id === s.selfId);
  const opp = s.players.find((p) => p.id !== s.selfId);
  const others = s.players.filter((p) => p.id !== s.selfId);
  const othersActive = others.filter((p) => !s.left.includes(p.id));
  const q = s.questions[s.round];
  usePreloadMedia(s.questions);
  const intro = now < s.roundStartAt;
  const remaining = Math.max(0, Math.min(QUESTION_MS, QUESTION_MS - (now - s.roundStartAt)));
  const myPick = s.pending[s.selfId];
  const oppPick = opp ? s.pending[opp.id] : undefined;
  const myScore = totalScore(s.selfId, s.history, s.questions);
  const oppScore = opp ? totalScore(opp.id, s.history, s.questions) : 0;
  const double = isDoubleRound(s.round);

  // --- sounds ---
  const lastSecond = useRef<number | null>(null);
  const secs = Math.ceil(remaining / 1000);
  useEffect(() => {
    if (intro || s.revealed || remaining <= 0) return;
    if (lastSecond.current !== secs) {
      if (lastSecond.current !== null) sfx.tick(secs <= 3);
      lastSecond.current = secs;
    }
  }, [secs, intro, s.revealed, remaining]);

  useEffect(() => {
    lastSecond.current = null;
    if (isDoubleRound(s.round)) sfx.double();
    else sfx.roundStart();
  }, [s.round, s.matchId]);

  useEffect(() => {
    if (!s.revealed || !q) return;
    const mine = s.history[s.round]?.[s.selfId];
    if (mine && mine.choice === q.answer) sfx.correct();
    else sfx.wrong();
  }, [s.revealed, s.round, q, s.history, s.selfId]);

  if (!q) return null;

  const myPoints = s.revealed ? pointsFor(s.history[s.round]?.[s.selfId], q, s.round) : 0;
  const oppPoints = s.revealed && opp ? pointsFor(s.history[s.round]?.[opp.id], q, s.round) : 0;

  const answeredOthers = othersActive.filter((p) => s.pending[p.id]).length;
  let status: string | null = null;
  if (s.revealed) {
    status = myPick?.choice === null ? "Time's up!" : myPoints > 0 ? "Correct!" : "Not quite!";
  } else if (night) {
    if (myPick && answeredOthers < othersActive.length) status = `Waiting for ${othersActive.length - answeredOthers} more…`;
    else if (!myPick && answeredOthers > 0 && !intro) status = `${answeredOthers} of ${othersActive.length} answered`;
    else if (!intro && remaining <= 0) status = "Time's up!";
  } else if (myPick && !oppPick) status = `Waiting for ${opp?.name ?? "opponent"}…`;
  else if (!myPick && oppPick && !intro) status = `${opp?.name ?? "Opponent"} has answered!`;
  else if (!intro && remaining <= 0) status = "Time's up!";

  const answered = Object.fromEntries(s.players.map((p) => [p.id, Boolean(s.pending[p.id]) && !s.revealed]));
  const table = night ? standings(s.players, [...s.results, { questions: s.questions, history: s.history }]) : [];

  return (
    <div className="flex flex-1 flex-col gap-4">
      <AnimatePresence>
        {intro && <RoundIntro round={s.round} topic={topic} night={night ? { set: s.set, sets: s.sets } : undefined} />}
      </AnimatePresence>

      {night ? (
        <Leaderboard rows={table} players={s.players} selfId={s.selfId} topicId={s.topicId} answered={answered} left={s.left} />
      ) : (
        <ScoreHeader
          topicId={s.topicId}
          me={{ player: me, score: myScore, answered: Boolean(myPick) && !s.revealed }}
          opp={{ player: opp, score: oppScore, answered: Boolean(oppPick) && !s.revealed }}
        />
      )}

      <div className="flex items-center justify-between px-1">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-white/50">
            {topic.emoji} {q.tag && TAG_LABEL[q.tag] ? TAG_LABEL[q.tag] : topic.name} ·{" "}
            <span className={q.difficulty === "hard" ? "text-rose-300" : q.difficulty === "easy" ? "text-emerald-300" : "text-amber-200"}>
              {q.difficulty}
            </span>
          </div>
          <div className="text-lg font-black">
            {night ? `R${s.set + 1}/${s.sets} · Q${s.round + 1}` : `Round ${s.round + 1}`}
            <span className="text-white/40">/{TOTAL_ROUNDS}</span>
            {double && <span className="ml-2 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-black text-ink">×2</span>}
          </div>
        </div>
        <TimerRing remainingMs={intro ? QUESTION_MS : s.revealed ? 0 : remaining} />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${s.matchId}-${s.round}`}
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 }}
          transition={{ duration: 0.25 }}
          className="flex flex-1 flex-col gap-4"
        >
          <div
            className={`relative grid min-h-36 place-items-center rounded-3xl p-5 text-center shadow-xl ring-1 ring-white/10 ${
              double ? "bg-gradient-to-br from-amber-500/30 to-orange-600/30" : "bg-panel-2"
            }`}
          >
            {q.media ? (
              <div className="flex w-full flex-col items-center gap-3">
                <QuestionMedia media={q.media} />
                <p className="text-lg font-extrabold leading-snug">{q.prompt}</p>
              </div>
            ) : (
              <p className="text-xl font-extrabold leading-snug">{q.prompt}</p>
            )}
          </div>

          <div className="grid gap-3">
            {q.options.map((opt, i) => {
              const isCorrect = i === q.answer;
              const mine = myPick?.choice === i;
              const pickedBy = s.revealed ? others.filter((p) => s.pending[p.id]?.choice === i) : [];
              const theirs = pickedBy.length > 0;
              let cls = "bg-white/10 hover:bg-white/15 ring-white/10";
              if (!s.revealed && mine) cls = "bg-violet-500/40 ring-violet-300";
              if (s.revealed) {
                if (isCorrect) cls = "bg-good ring-green-300 text-white";
                else if (mine || theirs) cls = "bg-bad/80 ring-red-300 text-white";
                else cls = "bg-white/5 ring-white/5 opacity-50";
              }
              return (
                <motion.button
                  key={i}
                  type="button"
                  disabled={intro || Boolean(myPick) || s.revealed || remaining <= 0}
                  onClick={() => {
                    sfx.tap();
                    session.answer(i);
                  }}
                  whileTap={{ scale: 0.97 }}
                  animate={s.revealed && isCorrect ? { scale: [1, 1.04, 1] } : { scale: 1 }}
                  className={`relative flex min-h-14 items-center gap-3 rounded-2xl px-4 py-3 text-left text-base font-bold ring-2 transition-colors ${cls}`}
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-black/20 text-sm font-black">
                    {LETTERS[i]}
                  </span>
                  <span className="flex-1">{opt}</span>
                  <span className="flex -space-x-2">
                    {mine && <Avatar player={me} color="var(--color-me)" size={26} />}
                    {pickedBy.map((p) => (
                      <Avatar key={p.id} player={p} color={playerColor(s.players, p.id, s.selfId)} size={26} />
                    ))}
                  </span>
                </motion.button>
              );
            })}
          </div>

          <div className="flex min-h-12 items-center justify-center gap-3">
            <AnimatePresence mode="wait">
              {status && (
                <motion.div
                  key={status}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={`text-center font-black ${
                    s.revealed ? (myPoints > 0 ? "text-green-400" : "text-red-400") : "animate-pulse-soft text-white/70"
                  } text-lg`}
                >
                  {status}
                  {s.revealed && night && (
                    <span className="ml-3 text-sm font-bold text-white/70">
                      You <span className="text-me">+{myPoints}</span>
                    </span>
                  )}
                  {s.revealed && !night && (
                    <span className="ml-3 text-sm font-bold text-white/70">
                      You <span className="text-me">+{myPoints}</span> · {opp?.name ?? "Opp"}{" "}
                      <span className="text-opp">+{oppPoints}</span>
                    </span>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
