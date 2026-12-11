"use client";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { MatchSession } from "@/lib/game/session";
import { getTopic } from "@/lib/data/topics";
import { Avatar } from "./Avatar";
import { Lobby } from "./Lobby";
import { NightPick } from "./NightPick";
import { NightResults } from "./NightResults";
import { creditNightSets } from "@/lib/nightCredit";
import { MuteToggle } from "./MuteToggle";
import { Playfield } from "./Playfield";
import { Results } from "./Results";

/**
 * Creates a session asynchronously on mount and closes it on unmount.
 * `factory` may also return a cleanup (e.g. to stop the bot).
 */
export function useMatchSession(
  factory: () => Promise<{ session: MatchSession; cleanup?: () => void }>,
  deps: unknown[],
): MatchSession | null {
  const [session, setSession] = useState<MatchSession | null>(null);
  useEffect(() => {
    let cancelled = false;
    let made: { session: MatchSession; cleanup?: () => void } | null = null;
    factory().then((r) => {
      if (cancelled) {
        r.cleanup?.();
        r.session.close();
        return;
      }
      made = r;
      setSession(r.session);
      void r.session.connect();
    });
    return () => {
      cancelled = true;
      made?.cleanup?.();
      made?.session.close();
      setSession(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return session;
}

const empty = { subscribe: () => () => {}, get: () => null };

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">{children}</div>;
}

function TopBar({ label }: { label: string }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <Link href="/" className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold transition hover:bg-white/20">
        ← Leave
      </Link>
      <div className="text-xs font-bold uppercase tracking-widest text-white/50">{label}</div>
      <MuteToggle />
    </div>
  );
}

function VsSplash({ session }: { session: MatchSession }) {
  const s = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  const opp = s.players.find((p) => p.id !== s.selfId);
  const topic = getTopic(s.topicId);
  return (
    <Centered>
      <div className="text-sm font-bold uppercase tracking-widest text-white/50">
        {topic.emoji} {topic.name}
      </div>
      <div className="flex items-center gap-6">
        <motion.div initial={{ x: -120, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="flex flex-col items-center gap-2">
          <Avatar player={session.self} color="var(--color-me)" size={80} />
          <div className="font-black">{session.self.name}</div>
        </motion.div>
        <motion.div initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.3 }} className="text-4xl font-black text-amber-300">
          VS
        </motion.div>
        <motion.div initial={{ x: 120, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="flex flex-col items-center gap-2">
          <Avatar player={opp} color="var(--color-opp)" size={80} />
          <div className="font-black">{opp?.name ?? "…"}</div>
        </motion.div>
      </div>
      <div className="animate-pulse-soft font-bold text-white/60">Get ready…</div>
    </Centered>
  );
}

export function GameScreen({ session, mode, code }: { session: MatchSession | null; mode: "bot" | "friend"; code?: string }) {
  const s = useSyncExternalStore(
    session ? session.subscribe : empty.subscribe,
    session ? session.getState : empty.get,
    session ? session.getState : empty.get,
  );

  // Bot matches start automatically once the bot has joined.
  const ready = mode === "bot" && s?.phase === "lobby" && s.players.length === 2;
  useEffect(() => {
    if (!ready || !session) return;
    const id = setTimeout(() => void session.startMatch(), 1800);
    return () => clearTimeout(id);
  }, [ready, session]);

  // Quiz night: credit XP for each round as soon as it ends.
  const resultsCount = s?.results.length ?? 0;
  useEffect(() => {
    if (s && s.mode === "night" && resultsCount > 0) creditNightSets(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultsCount, s?.mode]);

  const night = s?.mode === "night";
  const label = mode === "bot" ? "Practice vs Bot" : code ? `${night ? "Quiz night" : "Room"} ${code}` : "";

  let body: React.ReactNode;
  if (!session || !s || s.phase === "connecting") {
    body = (
      <Centered>
        <div className="size-12 animate-spin rounded-full border-4 border-white/20 border-t-violet-400" />
        <div className="font-bold text-white/70">Connecting…</div>
      </Centered>
    );
  } else if (s.phase === "error") {
    body = (
      <Centered>
        <div className="text-5xl">📡</div>
        <div className="text-xl font-black">Couldn&apos;t connect</div>
        <p className="text-sm text-white/60">{s.error}</p>
        <Link href="/" className="rounded-2xl bg-white/10 px-6 py-3 font-bold">Back home</Link>
      </Centered>
    );
  } else if (s.phase === "full") {
    body = (
      <Centered>
        <div className="text-5xl">🚪</div>
        <div className="text-xl font-black">This room is full</div>
        <p className="text-sm text-white/60">A game is already in progress here, or every seat is taken.</p>
        <Link href="/" className="rounded-2xl bg-white/10 px-6 py-3 font-bold">Start your own</Link>
      </Centered>
    );
  } else if (s.phase === "lobby") {
    body = mode === "bot" ? <VsSplash session={session} /> : <Lobby session={session} s={s} code={code ?? ""} />;
  } else if (s.phase === "picking") {
    body = <NightPick session={session} s={s} />;
  } else if (s.phase === "playing") {
    body = <Playfield session={session} s={s} />;
  } else if (night) {
    body = <NightResults session={session} s={s} />;
  } else {
    body = <Results session={session} s={s} code={code} mode={mode} />;
  }

  return (
    <>
      <TopBar label={label} />
      <AnimatePresence mode="wait">
        <motion.div
          key={s?.phase === "playing" ? `play-${s.matchId}` : s?.phase === "picking" ? `pick-${s.set}` : (s?.phase ?? "connecting")}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.25 }}
          className="flex flex-1 flex-col"
        >
          {body}
        </motion.div>
      </AnimatePresence>
    </>
  );
}
