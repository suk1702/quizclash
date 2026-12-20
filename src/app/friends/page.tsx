"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { MuteToggle } from "@/components/MuteToggle";
import { getTopic, TOPICS } from "@/lib/data/topics";
import { isWin, leaderboard, type GameRecord } from "@/lib/game/record";
import { loadHistory, useMyRecords, type LoadedHistory } from "@/lib/history";
import { useName } from "@/lib/profile";
import { ensureAnonymousUser } from "@/lib/supabase";

type Tab = "board" | "history";

const fmtMs = (ms: number | null) => (ms === null ? "—" : `${(ms / 1000).toFixed(2)}s`);
const PLACE = ["1st", "2nd", "3rd", "4th", "5th", "6th"];
const MEDAL = ["🥇", "🥈", "🥉"];

function when(ms: number): string {
  const d = new Date(ms);
  const days = Math.floor((Date.now() - ms) / 86_400_000);
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (days < 1 && new Date().getDate() === d.getDate()) return `Today ${time}`;
  if (days < 2) return `Yesterday ${time}`;
  return d.toLocaleDateString([], { day: "numeric", month: "short" });
}

export default function FriendsPage() {
  const name = useName();
  const local = useMyRecords();
  const [loaded, setLoaded] = useState<(LoadedHistory & { uid: string | null }) | null>(null);
  const [tab, setTab] = useState<Tab>("board");
  const [topic, setTopic] = useState<string>("all");

  useEffect(() => {
    let live = true;
    void ensureAnonymousUser(name || "Player")
      .then(async (uid) => ({ ...(await loadHistory(uid)), uid }))
      .then((h) => live && setLoaded(h));
    return () => {
      live = false;
    };
  }, [name, local.length]);

  const mine = loaded?.mine ?? local;
  const all = loaded?.all ?? local;
  const myKeys = useMemo(() => new Set([...mine.map((r) => r.selfKey), ...(loaded?.uid ? [loaded.uid] : [])]), [mine, loaded?.uid]);
  const rows = useMemo(() => leaderboard(all, topic === "all" ? undefined : topic), [all, topic]);
  const history = useMemo(() => (topic === "all" ? mine : mine.filter((r) => r.topics.includes(topic))), [mine, topic]);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-between">
        <Link href="/" className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold transition hover:bg-white/20">
          ← Home
        </Link>
        <div className="text-xs font-bold uppercase tracking-widest text-white/50">Friends &amp; history</div>
        <MuteToggle />
      </div>

      <div className="grid grid-cols-2 rounded-2xl bg-white/5 p-1 ring-1 ring-white/10" role="tablist">
        {(
          [
            ["board", "🏆 Leaderboard"],
            ["history", "📜 History"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-xl py-2.5 text-sm font-black transition ${tab === id ? "bg-white text-ink" : "text-white/60"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {[{ id: "all", emoji: "✨", name: "All" }, ...TOPICS].map((t) => (
          <button
            key={t.id}
            onClick={() => setTopic(t.id)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ring-1 transition ${
              topic === t.id ? "bg-white text-ink ring-white" : "bg-white/5 text-white/70 ring-white/10"
            }`}
          >
            {t.emoji} {t.name}
          </button>
        ))}
      </div>

      {tab === "board" ? (
        <Leaderboard rows={rows} myKeys={myKeys} topic={topic} online={Boolean(loaded?.online)} />
      ) : (
        <History records={history} myKeys={myKeys} />
      )}
    </div>
  );
}

function Leaderboard({ rows, myKeys, topic, online }: { rows: ReturnType<typeof leaderboard>; myKeys: Set<string>; topic: string; online: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold text-white/50">
        {online
          ? "You and everyone you've played with, from all their games."
          : "Games played in this browser. Add Supabase keys to see your friends' games too."}{" "}
        Bot practice doesn&apos;t count{topic !== "all" ? "; quiz nights only count under All" : ""}.
      </p>
      {rows.length === 0 && (
        <div className="rounded-3xl bg-panel p-6 text-center ring-1 ring-white/10">
          <div className="text-4xl">🏟️</div>
          <div className="mt-2 font-black">No games with friends yet</div>
          <p className="mt-1 text-sm text-white/60">Challenge a friend or start a quiz night: everyone you play shows up here.</p>
        </div>
      )}
      {rows.map((r, i) => {
        const me = myKeys.has(r.key);
        return (
          <motion.div
            key={r.key}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i, 10) * 0.04 }}
            className={`flex items-center gap-3 rounded-2xl p-3 ring-1 ${me ? "bg-violet-500/20 ring-violet-400/50" : "bg-panel ring-white/10"}`}
          >
            <div className="w-7 text-center text-lg font-black">{MEDAL[i] ?? i + 1}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-black">
                {r.name}
                {me && <span className="ml-1 text-xs font-bold text-violet-300">(you)</span>}
              </div>
              <div className="text-[11px] font-semibold text-white/50">
                {r.games} game{r.games === 1 ? "" : "s"} · {r.accuracy}% accuracy · fastest {fmtMs(r.fastestMs)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xl font-black tabular-nums">{r.wins}</div>
              <div className="text-[10px] font-bold uppercase text-white/50">{r.winRate}% wins</div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

function History({ records, myKeys }: { records: GameRecord[]; myKeys: Set<string> }) {
  if (records.length === 0) {
    return (
      <div className="rounded-3xl bg-panel p-6 text-center ring-1 ring-white/10">
        <div className="text-4xl">📜</div>
        <div className="mt-2 font-black">No games yet</div>
        <p className="mt-1 text-sm text-white/60">Finished games show up here.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {records.slice(0, 100).map((r) => {
        const me = r.players.find((p) => myKeys.has(p.key)) ?? r.players.find((p) => p.key === r.selfKey);
        const players = [...r.players].sort((a, b) => a.place - b.place || b.score - a.score);
        const won = me ? isWin(r, me.key) : false;
        const tied = me && me.place === 0 && !won;
        const verdict =
          r.mode === "night"
            ? me
              ? `${MEDAL[me.place] ?? ""} ${PLACE[me.place] ?? `${me.place + 1}th`} of ${r.players.length}`
              : ""
            : won
              ? "Won"
              : tied
                ? "Draw"
                : "Lost";
        const icon = r.mode === "bot" ? "🤖" : r.mode === "night" ? "🎉" : "⚔️";
        const topics = r.mode === "night" ? r.topics.map((t) => getTopic(t).emoji).join(" ") : `${getTopic(r.topics[0]).emoji} ${getTopic(r.topics[0]).name}`;
        return (
          <div key={r.id} className="rounded-2xl bg-panel p-3 ring-1 ring-white/10">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 truncate text-sm font-black">
                {icon} {r.mode === "night" ? `Quiz night · ${r.topics.length} rounds` : topics}
              </div>
              <div
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-black ${
                  won || (r.mode === "night" && me?.place === 0) ? "bg-emerald-400/20 text-emerald-300" : tied ? "bg-amber-400/20 text-amber-200" : "bg-white/10 text-white/70"
                }`}
              >
                {verdict}
              </div>
            </div>
            <div className="mt-0.5 text-[11px] font-semibold text-white/45">
              {when(r.playedAt)} · {r.difficulty}
              {r.mode === "night" && ` · ${topics}`}
              {r.sudden && " · sudden death"}
              {r.forfeit && " · someone left"}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold">
              {players.map((p) => (
                <span key={p.key} className={myKeys.has(p.key) ? "text-violet-200" : "text-white/70"}>
                  {p.bot ? "🤖 " : ""}
                  {myKeys.has(p.key) ? "You" : p.name} <span className="tabular-nums text-white">{p.score}</span>
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
