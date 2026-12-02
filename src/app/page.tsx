"use client";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MuteToggle } from "@/components/MuteToggle";
import { NameGate } from "@/components/NameGate";
import { TOPICS, type TopicId, isTopicId } from "@/lib/data/topics";
import { levelProgress, titleForLevel } from "@/lib/game/levels";
import { BOT_SKILLS, type BotDifficulty } from "@/lib/game/bot";
import { makeRoomCode, markHost, normalizeRoomCode, safeGet, safeSet, useName } from "@/lib/profile";
import { syncProgressFromServer, useProgress } from "@/lib/progress";
import { unlockAudio } from "@/lib/sound";
import { ensureAnonymousUser, isSupabaseConfigured } from "@/lib/supabase";

export default function Home() {
  const router = useRouter();
  const name = useName();
  const progress = useProgress();
  const [mounted, setMounted] = useState(false);
  const [topic, setTopic] = useState<TopicId>("general");
  const [difficulty, setDifficulty] = useState<BotDifficulty>("normal");
  const [joinCode, setJoinCode] = useState("");
  const [editingName, setEditingName] = useState(false);

  useEffect(() => {
    setMounted(true);
    const t = safeGet(localStorage, "qc-topic");
    if (isTopicId(t)) setTopic(t);
    const d = safeGet(localStorage, "qc-bot");
    if (d && d in BOT_SKILLS) setDifficulty(d as BotDifficulty);
  }, []);

  useEffect(() => {
    if (!name) return;
    void ensureAnonymousUser(name).then((uid) => syncProgressFromServer(uid));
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
  const playBot = () => {
    unlockAudio();
    safeSet(localStorage, "qc-bot", difficulty);
    router.push(`/bot/${topic}?d=${difficulty}`);
  };
  const challenge = () => {
    unlockAudio();
    const code = makeRoomCode();
    markHost(code, topic);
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

      <button
        onClick={() => setEditingName(true)}
        className="-mt-2 self-start text-left text-sm font-semibold text-white/60"
      >
        Playing as <span className="font-black text-white">{name}</span> <span className="underline">change</span>
      </button>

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

      <section className="grid gap-3">
        <button
          onClick={challenge}
          className="rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 py-4 text-lg font-black shadow-lg shadow-fuchsia-500/30 transition active:scale-[0.98]"
        >
          ⚔️ Challenge a Friend
        </button>
        <div className="flex gap-2">
          <button
            onClick={playBot}
            className="flex-1 rounded-2xl bg-white/10 py-4 text-lg font-black ring-1 ring-white/15 transition hover:bg-white/15 active:scale-[0.98]"
          >
            🤖 Play vs Bot
          </button>
          <div className="flex flex-col justify-center gap-1 rounded-2xl bg-white/5 p-1 ring-1 ring-white/10" role="radiogroup" aria-label="Bot difficulty">
            {(Object.keys(BOT_SKILLS) as BotDifficulty[]).map((d) => (
              <button
                key={d}
                role="radio"
                aria-checked={difficulty === d}
                onClick={() => setDifficulty(d)}
                className={`rounded-lg px-3 py-0.5 text-[11px] font-bold capitalize transition ${
                  difficulty === d ? "bg-white text-ink" : "text-white/60"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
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

      <footer className="mt-auto text-center text-[11px] font-semibold text-white/40">
        {isSupabaseConfigured ? "🟢 Online mode: invite links work anywhere" : "🟡 Local mode: add Supabase keys to play online"}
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
