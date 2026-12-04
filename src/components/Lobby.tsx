"use client";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { getTopic } from "@/lib/data/topics";
import type { MatchSession, MatchState } from "@/lib/game/session";
import { titleForLevel } from "@/lib/game/levels";
import { DIFFICULTY_LABEL, type PlayerInfo } from "@/lib/game/types";
import { isSupabaseConfigured } from "@/lib/supabase";
import { Avatar } from "./Avatar";

function Slot({ player, color, label, topicId }: { player?: PlayerInfo; color: string; label: string; topicId: string }) {
  const level = player?.levels?.[topicId] ?? 1;
  return (
    <motion.div layout className="flex flex-1 flex-col items-center gap-2 rounded-3xl bg-white/5 p-4 text-center ring-1 ring-white/10">
      {player ? (
        <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
          <Avatar player={player} color={color} size={64} />
        </motion.div>
      ) : (
        <div className="grid size-16 animate-pulse-soft place-items-center rounded-full border-2 border-dashed border-white/30 text-2xl">?</div>
      )}
      <div className="w-full truncate font-extrabold">{player?.name ?? "Waiting…"}</div>
      <div className="text-xs font-semibold text-white/50">{player ? `Lv ${level} · ${titleForLevel(level)}` : label}</div>
    </motion.div>
  );
}

export function Lobby({ session, s, code }: { session: MatchSession; s: MatchState; code: string }) {
  const topic = getTopic(s.topicId);
  const host = s.players.find((p) => p.id === s.hostId) ?? (session.isHost ? session.self : undefined);
  const guest = s.players.find((p) => p.id !== s.hostId);
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    setUrl(`${window.location.origin}/room/${code}`);
    setCanShare(typeof navigator.share === "function");
  }, [code]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const el = document.createElement("textarea");
      el.value = url;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex flex-1 flex-col gap-5">
      <div className={`rounded-3xl bg-gradient-to-br ${topic.gradient} p-5 text-ink shadow-xl`}>
        <div className="text-xs font-black uppercase tracking-widest opacity-70">Topic</div>
        <div className="text-3xl font-black">
          {topic.emoji} {topic.name}
        </div>
        <div className="mt-2 inline-block rounded-full bg-ink/80 px-3 py-0.5 text-xs font-black uppercase tracking-wider text-white">
          {DIFFICULTY_LABEL[s.difficulty]}
          {s.difficulty === "mixed" && " · easy → hard"}
        </div>
        <div className="mt-1 text-sm font-bold opacity-75">7 rounds · 10s each · final round double points</div>
      </div>

      {session.isHost && (
        <div className="rounded-3xl bg-panel p-4 ring-1 ring-white/10">
          <div className="text-center text-xs font-bold uppercase tracking-widest text-white/50">Room code</div>
          <div className="my-1 text-center font-mono text-4xl font-black tracking-[0.3em]">{code}</div>
          <div className="mt-3 truncate rounded-xl bg-black/30 px-3 py-2 text-center text-sm text-white/70">{url}</div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={copy} className="rounded-xl bg-white/10 py-3 font-bold transition hover:bg-white/20 active:scale-95">
              {copied ? "Copied! ✓" : "Copy link"}
            </button>
            <button
              onClick={() =>
                canShare
                  ? navigator.share({ title: "QuizClash", text: `Think you know ${topic.name}? Beat me on QuizClash!`, url }).catch(() => {})
                  : copy()
              }
              className="rounded-xl bg-white/10 py-3 font-bold transition hover:bg-white/20 active:scale-95"
            >
              Share…
            </button>
          </div>
          {!isSupabaseConfigured && (
            <p className="mt-3 rounded-xl bg-amber-400/15 p-3 text-xs font-semibold text-amber-200">
              Local mode: this link only works in another tab of this browser. Add your Supabase keys to play with friends online.
            </p>
          )}
        </div>
      )}

      <div className="flex items-stretch gap-3">
        <Slot player={host} color={host?.id === s.selfId ? "var(--color-me)" : "var(--color-opp)"} label="Host" topicId={s.topicId} />
        <div className="grid place-items-center text-2xl font-black text-white/40">VS</div>
        <Slot player={guest} color={guest?.id === s.selfId ? "var(--color-me)" : "var(--color-opp)"} label="Share the link!" topicId={s.topicId} />
      </div>

      <div className="mt-auto">
        {session.isHost ? (
          <button
            disabled={!guest || starting}
            onClick={async () => {
              setStarting(true);
              await session.startMatch();
              setStarting(false);
            }}
            className="w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 py-4 text-lg font-black text-ink shadow-lg shadow-emerald-500/30 transition active:scale-[0.98] disabled:opacity-40"
          >
            {guest ? (starting ? "Starting…" : "Start match") : "Waiting for opponent…"}
          </button>
        ) : (
          <div className="animate-pulse-soft text-center font-bold text-white/70">
            {host ? `Waiting for ${host.name} to start…` : "Looking for the host…"}
          </div>
        )}
        {s.error && <p className="mt-2 text-center text-sm text-red-300">{s.error}</p>}
      </div>
    </div>
  );
}
