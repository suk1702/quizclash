"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getTopic } from "@/lib/data/topics";
import { playerColor } from "@/lib/colors";
import { applySudden, nightStats, standings } from "@/lib/game/night";
import type { MatchSession, MatchState } from "@/lib/game/session";
import { creditedXp } from "@/lib/nightCredit";
import { nightRecord } from "@/lib/game/record";
import { saveRecord } from "@/lib/history";
import { sfx } from "@/lib/sound";
import { Avatar } from "./Avatar";
import { BadgeToasts } from "./BadgeToasts";
import { AnimatedNumber } from "./AnimatedNumber";

const fmtMs = (ms: number | null) => (ms === null ? "—" : `${(ms / 1000).toFixed(2)}s`);
const PODIUM = [
  { place: 1, height: "h-28", medal: "🥈", glow: "from-slate-200 to-slate-400" },
  { place: 0, height: "h-36", medal: "🏆", glow: "from-amber-200 to-amber-400" },
  { place: 2, height: "h-20", medal: "🥉", glow: "from-orange-300 to-amber-700" },
];

export function NightResults({ session, s }: { session: MatchSession; s: MatchState }) {
  const rows = useMemo(() => applySudden(standings(s.players, s.results), s.sudden), [s.players, s.results, s.sudden]);
  const mine = useMemo(() => nightStats(s.selfId, s.results), [s.selfId, s.results]);
  const myRow = rows.find((r) => r.player.id === s.selfId);
  const xp = creditedXp(s.results.map((r) => r.matchId));
  const winners = rows.filter((r) => r.rank === 0);
  const [asked, setAsked] = useState(false);
  const othersActive = s.players.some((p) => p.id !== s.selfId && !s.left.includes(p.id));

  useEffect(() => {
    if (s.results.length > 0) saveRecord(nightRecord(s), s.players.find((p) => p.id === s.selfId)?.uid ?? null);
    if (myRow?.rank === 0) sfx.win();
    else if ((myRow?.rank ?? 9) <= 2) sfx.correct();
    else sfx.lose();
    setAsked(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.results.length]);

  const suddenWinner = s.sudden?.winner ? s.players.find((p) => p.id === s.sudden?.winner) : null;
  const headline = suddenWinner
    ? suddenWinner.id === s.selfId
      ? "You win on sudden death!"
      : `${suddenWinner.name} wins on sudden death!`
    : winners.length > 1
      ? "It's a tie!"
      : winners[0]?.player.id === s.selfId
        ? "You win the night!"
        : `${winners[0]?.player.name ?? "Someone"} wins!`;

  return (
    <div className="flex flex-1 flex-col gap-4">
      <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 200, damping: 14 }} className="text-center">
        <div className="text-xs font-bold uppercase tracking-widest text-white/50">Quiz night · {s.results.length} rounds</div>
        <h1 className="bg-gradient-to-r from-amber-200 via-pink-300 to-violet-300 bg-clip-text text-4xl font-black text-transparent">{headline}</h1>
      </motion.div>

      <div className="flex items-end justify-center gap-2">
        {PODIUM.map(({ place, height, medal, glow }, i) => {
          const r = rows[place];
          if (!r) return <div key={place} className="flex-1" />;
          return (
            <motion.div
              key={r.player.id}
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 + (2 - i) * 0.25, type: "spring" }}
              className="flex min-w-0 flex-1 flex-col items-center gap-1"
            >
              <Avatar player={r.player} color={playerColor(s.players, r.player.id, s.selfId)} size={place === 0 ? 60 : 48} />
              <div className="w-full truncate text-center text-sm font-black">{r.player.id === s.selfId ? "You" : r.player.name}</div>
              <div className="text-lg font-black tabular-nums">
                <AnimatedNumber value={r.total} duration={1} />
              </div>
              <div className={`grid w-full ${height} place-items-start justify-center rounded-t-2xl bg-gradient-to-b ${glow} pt-2 text-2xl text-ink shadow-lg`}>
                {r.rank === 0 ? "🏆" : medal}
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-3xl bg-panel ring-1 ring-white/10">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[10px] uppercase tracking-wider text-white/40">
              <th className="px-3 py-2 text-left">Player</th>
              {s.results.map((r, i) => (
                <th key={r.matchId} className="px-1 py-2 text-center" title={getTopic(r.topicId).name}>
                  R{i + 1} {getTopic(r.topicId).emoji}
                </th>
              ))}
              <th className="px-3 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.player.id} className={r.player.id === s.selfId ? "bg-sky-400/10" : ""}>
                <td className="max-w-28 truncate px-3 py-1.5 font-bold">
                  <span className="mr-1 text-white/40">{r.rank + 1}.</span>
                  {r.player.id === s.selfId ? "You" : r.player.name}
                  {s.left.includes(r.player.id) && <span className="text-white/40"> (left)</span>}
                </td>
                {r.perSet.map((pts, i) => (
                  <td key={i} className="px-1 py-1.5 text-center tabular-nums text-white/70">
                    {pts}
                  </td>
                ))}
                <td className="px-3 py-1.5 text-right font-black tabular-nums" style={{ color: playerColor(s.players, r.player.id, s.selfId) }}>
                  {r.total}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <BadgeToasts gameKey={s.results[0]?.matchId ?? ""} />

      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Accuracy", `${mine.accuracy}%`, `${mine.correct}/${mine.answered} correct`],
          ["Fastest", fmtMs(mine.fastestMs), "correct answer"],
          ["XP gained", `+${xp}`, "across all topics"],
        ].map(([label, value, sub], i) => (
          <motion.div
            key={label}
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.8 + i * 0.1 }}
            className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/50">{label}</div>
            <div className="text-2xl font-black">{value}</div>
            <div className="text-[10px] font-semibold text-white/40">{sub}</div>
          </motion.div>
        ))}
      </div>

      <div className="mt-auto grid gap-2">
        {session.isHost ? (
          <button
            disabled={!othersActive}
            onClick={() => session.requestRematch()}
            className="rounded-2xl bg-gradient-to-r from-amber-300 to-pink-400 py-4 text-lg font-black text-ink shadow-lg transition active:scale-[0.98] disabled:opacity-40"
          >
            {!othersActive ? "Everyone else left" : s.rematchRequested ? "Players want another! Play again" : "Play another quiz night"}
          </button>
        ) : (
          <button
            disabled={asked || s.peerLeft}
            onClick={() => {
              setAsked(true);
              session.requestRematch();
            }}
            className="rounded-2xl bg-gradient-to-r from-amber-300 to-pink-400 py-4 text-lg font-black text-ink shadow-lg transition active:scale-[0.98] disabled:opacity-40"
          >
            {s.peerLeft ? "Host left" : asked ? "Asked the host…" : "Ask for another night"}
          </button>
        )}
        <Link href="/" className="rounded-2xl bg-white/10 py-4 text-center text-lg font-black transition hover:bg-white/15">
          Home
        </Link>
      </div>
    </div>
  );
}
