"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MuteToggle } from "@/components/MuteToggle";
import { NameGate } from "@/components/NameGate";
import { TOPICS, type TopicId, isTopicId } from "@/lib/data/topics";
import { levelProgress, titleForLevel } from "@/lib/game/levels";
import { DIFFICULTY_LABEL, MATCH_DIFFICULTIES, isMatchDifficulty, type MatchDifficulty } from "@/lib/game/types";
import { makeRoomCode, markHost, normalizeRoomCode, safeGet, safeSet, useName } from "@/lib/profile";
import { syncProgressFromServer, useProgress } from "@/lib/progress";
import { syncSeenFromServer } from "@/lib/seen";
import { unlockAudio } from "@/lib/sound";
import { ensureAnonymousUser, isSupabaseConfigured } from "@/lib/supabase";

export default function Home() {
  const router = useRouter();
  const name = useName();
  const progress = useProgress();
  const [mounted, setMounted] = useState(false);
  const [topic, setTopic] = useState<TopicId>("general");
  const [difficulty, setDifficulty] = useState<MatchDifficulty>("mixed");
  const [joinCode, setJoinCode] = useState("");
  const [editingName, setEditingName] = useState(false);

  useEffect(() => {
    setMounted(true);
    const t = safeGet(localStorage, "qc-topic");
    if (isTopicId(t)) setTopic(t);
    const d = safeGet(localStorage, "qc-difficulty");
    if (isMatchDifficulty(d)) setDifficulty(d);
  }, []);

  useEffect(() => {
    if (!name) return;
    void ensureAnonymousUser(name).then((uid) => Promise.all([syncProgressFromServer(uid), syncSeenFromServer(uid)]));
  }, [name]);

  if (!mounted) return null;
  if (!name || editingName) {
    return (
      <>
        <Logo />
        <NameGate
          title={editingName ? "Change your nickname" : "Ready to clash? Pick a nickname"}
          cta={editingName ? "Save" : "Let's go"}
          initial={editingName ? name : ""}
          onDone={() => setEditingName(false)}
        />
        {editingName && (
          <button className="mt-3 text-sm font-bold text-white/50" onClick={() => setEditingName(false)}>
            Cancel
          </button>
        )}
      </>
    );
  }

  const pickTopic = (id: TopicId) => {
    setTopic(id);
    safeSet(localStorage, "qc-topic", id);
  };
  const pickDifficulty = (d: MatchDifficulty) => {
    setDifficulty(d);
    safeSet(localStorage, "qc-difficulty", d);
  };
  const playBot = () => {
    unlockAudio();
    router.push(`/bot/${topic}?d=${difficulty}`);
  };
  const challenge = () => {
    unlockAudio();
    const code = makeRoomCode();
    markHost(code, topic, difficulty);
    router.push(`/room/${code}`);
  };
  const quizNight = () => {
    unlockAudio();
    const code = makeRoomCode();
    markHost(code, topic, difficulty, "night");
    router.push(`/room/${code}`);
  };
  const join = (e: React.FormEvent) => {
    e.preventDefault();
    const code = normalizeRoomCode(joinCode);
    if (code.length >= 4) {
      unlockAudio();
      router.push(`/room/${code}`);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-5">
      <div className="flex items-center justify-between">
        <Logo />
        <MuteToggle />
      </div>

      <div className="-mt-2 flex items-center justify-between gap-3">
        <button onClick={() => setEditingName(true)} className="min-w-0 truncate text-left text-sm font-semibold text-white/60">
          Playing as <span className="font-black text-white">{name}</span> <span className="underline">change</span>
        </button>
        <Link
          href="/friends"
          className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs font-black ring-1 ring-white/15 transition hover:bg-white/20"
        >
          🏆 Friends &amp; history
        </Link>
      </div>

      <section>
        <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-white/50">Pick a topic</h2>
        <div className="grid grid-cols-2 gap-3">
          {TOPICS.map((t, i) => {
            const p = levelProgress(progress[t.id]?.xp ?? 0);
            const selected = t.id === topic;
            return (
              <motion.button
                key={t.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => pickTopic(t.id)}
                aria-pressed={selected}
                className={`relative overflow-hidden rounded-3xl p-3 text-left ring-2 transition ${
                  selected ? "ring-white" : "ring-transparent opacity-80 hover:opacity-100"
                } bg-gradient-to-br ${t.gradient} text-ink shadow-lg`}
              >
                <div className="text-3xl">{t.emoji}</div>
                <div className="mt-1 font-black leading-tight">{t.name}</div>
                <div className="truncate text-[10px] font-bold opacity-70">{t.tagline}</div>
                <div className="text-[11px] font-bold opacity-75">
                  Lv {p.level} · {titleForLevel(p.level)}
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/20">
                  <div className="h-full rounded-full bg-ink/70" style={{ width: `${p.fraction * 100}%` }} />
                </div>
                {selected && (
                  <motion.div layoutId="topic-check" className="absolute right-3 top-3 grid size-6 place-items-center rounded-full bg-ink text-xs text-white">
                    ✓
                  </motion.div>
                )}
              </motion.button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-white/50">Difficulty</h2>
        <div className="grid grid-cols-4 gap-1 rounded-2xl bg-white/5 p-1 ring-1 ring-white/10" role="radiogroup" aria-label="Difficulty">
          {MATCH_DIFFICULTIES.filter((d) => d !== "negative").map((d) => (
            <button
              key={d}
              role="radio"
              aria-checked={difficulty === d}
              onClick={() => pickDifficulty(d)}
              className={`rounded-xl py-2 text-sm font-black transition ${difficulty === d ? "bg-white text-ink" : "text-white/60 hover:text-white"}`}
            >
              {DIFFICULTY_LABEL[d]}
            </button>
          ))}
        </div>
        <button
          role="radio"
          aria-checked={difficulty === "negative"}
          onClick={() => pickDifficulty("negative")}
          className={`mt-2 flex w-full items-center gap-3 rounded-2xl p-3 text-left ring-1 transition ${
            difficulty === "negative" ? "bg-rose-400 text-ink ring-rose-200" : "bg-white/5 text-white ring-white/10 hover:bg-white/10"
          }`}
        >
          <span className="text-2xl">➖</span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-black">Negative points mode</span>
            <span className={`block text-[11px] font-semibold ${difficulty === "negative" ? "text-ink/70" : "text-white/50"}`}>
              Wrong answers cost 10. Pass if you&apos;re not sure. Medium &amp; hard questions only.
            </span>
          </span>
          {difficulty === "negative" && <span className="grid size-6 place-items-center rounded-full bg-ink text-xs text-white">✓</span>}
        </button>
        <p className="mt-1.5 text-center text-[11px] font-semibold text-white/45">
          {difficulty === "negative"
            ? "Rounds 1–3 medium, 4–7 hard. Wrong = −10 (−20 on the double round), pass or timeout = 0. Power-ups on the hard questions."
            : difficulty === "mixed"
            ? "Starts easy, ends hard. Power-ups 🌓 ✖️2 ❄️ unlock on the last two (hard) questions."
            : difficulty === "hard"
              ? "Every question is hard, and you get power-ups: 🌓 50:50, ✖️2 Double, ❄️ Freeze."
              : `Every question is ${DIFFICULTY_LABEL[difficulty].toLowerCase()}. Bots play at the same level.`}
        </p>
      </section>

      <section className="grid gap-3">
        <button
          onClick={challenge}
          className="rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 py-4 text-lg font-black shadow-lg shadow-fuchsia-500/30 transition active:scale-[0.98]"
        >
          ⚔️ Challenge a Friend
        </button>
        <button
          onClick={quizNight}
          className="rounded-2xl bg-gradient-to-r from-amber-300 to-pink-400 py-4 text-lg font-black text-ink shadow-lg shadow-pink-500/20 transition active:scale-[0.98]"
        >
          🎉 Quiz Night <span className="text-sm font-bold opacity-70">· 3–6 players</span>
        </button>
        <button
          onClick={playBot}
          className="rounded-2xl bg-white/10 py-4 text-lg font-black ring-1 ring-white/15 transition hover:bg-white/15 active:scale-[0.98]"
        >
          🤖 Play vs Bot
        </button>
      </section>

      <form onSubmit={join} className="flex gap-2">
        <input
          value={joinCode}
          onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
          placeholder="Got a room code?"
          aria-label="Room code"
          className="min-w-0 flex-1 rounded-2xl bg-white/10 px-4 py-3 font-mono font-bold uppercase tracking-widest outline-none ring-2 ring-transparent placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-white/40 focus:ring-violet-400"
        />
        <button disabled={joinCode.length < 4} className="rounded-2xl bg-white/15 px-5 font-black transition disabled:opacity-40">
          Join
        </button>
      </form>

      <footer className="mt-auto space-y-1 text-center text-[11px] font-semibold text-white/40">
        <div>{isSupabaseConfigured ? "🟢 Online mode: invite links work anywhere" : "🟡 Local mode: add Supabase keys to play online"}</div>
        <div>
          Many questions from{" "}
          <a href="https://opentdb.com" target="_blank" rel="noreferrer" className="underline">
            Open Trivia DB
          </a>
          , licensed{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline">
            CC BY-SA 4.0
          </a>
        </div>
        <div>
          Flags: flag-icons (MIT) · Logos: Simple Icons (CC0; trademarks of their owners) · Photos: Wikimedia Commons, credited
          on each
        </div>
      </footer>
    </div>
  );
}

function Logo() {
  return (
    <div className="text-3xl font-black tracking-tight">
      Quiz<span className="text-amber-300">⚡</span>
      <span className="bg-gradient-to-r from-fuchsia-400 to-violet-400 bg-clip-text text-transparent">Clash</span>
    </div>
  );
}
