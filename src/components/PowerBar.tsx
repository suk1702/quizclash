"use client";
import { AnimatePresence, motion } from "framer-motion";
import { POWER_INFO, powerBlockReason, usedPowers, type PowerUse } from "@/lib/game/powers";
import type { MatchSession, MatchState } from "@/lib/game/session";
import { POWER_IDS, type PlayerInfo } from "@/lib/game/types";
import { sfx } from "@/lib/sound";

/** The three power-up buttons. They only light up on hard questions. */
export function PowerBar({ session, s, canAct }: { session: MatchSession; s: MatchState; canAct: boolean }) {
  const q = s.questions[s.round];
  const used = usedPowers(s.selfId, s.history, s.powerLog);
  const isHard = q?.difficulty === "hard";
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="flex w-full gap-2">
        {POWER_IDS.map((id) => {
          const info = POWER_INFO[id];
          const reason = powerBlockReason(id, s.selfId, q, s.round, s.history, s.powerLog);
          const spent = used.has(id);
          const enabled = canAct && !reason;
          return (
            <button
              key={id}
              type="button"
              disabled={!enabled}
              title={reason ?? info.help}
              aria-label={`${info.label}: ${reason ?? info.help}`}
              onClick={() => {
                if (id === "freeze") sfx.freeze();
                else sfx.power();
                session.usePower(id);
              }}
              className={`flex flex-1 flex-col items-center rounded-2xl px-2 py-1.5 text-xs font-black ring-1 transition ${
                spent
                  ? "bg-white/5 text-white/25 line-through ring-white/5"
                  : enabled
                    ? "bg-gradient-to-b from-violet-500/50 to-fuchsia-600/40 text-white ring-violet-300/60 hover:brightness-110 active:scale-95"
                    : "bg-white/5 text-white/40 ring-white/10"
              }`}
            >
              <span className="text-lg leading-none">{info.icon}</span>
              {info.label}
            </button>
          );
        })}
      </div>
      {!isHard && used.size < POWER_IDS.length && (
        <div className="text-[11px] font-semibold text-white/40">Power-ups unlock on hard questions</div>
      )}
    </div>
  );
}

function describe(u: PowerUse, players: PlayerInfo[], selfId: string): string {
  const name = u.from === selfId ? "You" : (players.find((p) => p.id === u.from)?.name ?? "Someone");
  if (u.power === "freeze") return u.from === selfId ? "❄️ You froze everyone! −3s" : `❄️ ${name} froze you! −3s`;
  if (u.power === "double") return u.from === selfId ? "✖️2 You're going double" : `✖️2 ${name} is going double`;
  return `🌓 ${name} used 50:50`;
}

/** Short alerts when anyone uses a power-up on the current question. */
export function PowerToasts({ s }: { s: MatchState }) {
  return (
    <div className="flex min-h-0 flex-wrap justify-center gap-1.5" aria-live="polite">
      <AnimatePresence>
        {s.powerLog.map((u) => (
          <motion.div
            key={`${u.from}-${u.power}`}
            initial={{ opacity: 0, scale: 0.7, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`rounded-full px-3 py-1 text-xs font-black ${
              u.power === "freeze" && u.from !== s.selfId ? "bg-sky-400/25 text-sky-100 ring-1 ring-sky-300/50" : "bg-white/10 text-white/80"
            }`}
          >
            {describe(u, s.players, s.selfId)}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
