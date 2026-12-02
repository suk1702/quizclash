"use client";
import { useSyncExternalStore } from "react";
import { TOPICS } from "./data/topics.ts";
import { levelForXp } from "./game/levels.ts";
import { getSupabase } from "./supabase.ts";
import { safeGet, safeSet } from "./profile.ts";

export interface TopicProgress {
  xp: number;
  matches: number;
  wins: number;
}
export type ProgressMap = Record<string, TopicProgress>;

const KEY = "qc-progress-v1";
const EMPTY: TopicProgress = { xp: 0, matches: 0, wins: 0 };
const listeners = new Set<() => void>();
let cache: ProgressMap | null = null;
const SERVER_SNAPSHOT: ProgressMap = {};

function read(): ProgressMap {
  if (cache) return cache;
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    cache = JSON.parse(safeGet(localStorage, KEY) ?? "{}") as ProgressMap;
  } catch {
    cache = {};
  }
  return cache;
}
function write(next: ProgressMap) {
  cache = next;
  safeSet(localStorage, KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

export function getTopicProgress(topicId: string): TopicProgress {
  return read()[topicId] ?? EMPTY;
}

export function getLevels(): Record<string, number> {
  const p = read();
  return Object.fromEntries(TOPICS.map((t) => [t.id, levelForXp(p[t.id]?.xp ?? 0)]));
}

export function useProgress(): ProgressMap {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    read,
    () => SERVER_SNAPSHOT,
  );
}

/** Applies a finished match locally and (best effort) to Supabase. */
export function recordMatch(topicId: string, xpGained: number, won: boolean, uid: string | null) {
  const before = getTopicProgress(topicId);
  const after: TopicProgress = {
    xp: before.xp + xpGained,
    matches: before.matches + 1,
    wins: before.wins + (won ? 1 : 0),
  };
  write({ ...read(), [topicId]: after });

  const sb = getSupabase();
  if (sb && uid) {
    void sb
      .rpc("award_xp", { p_topic_id: topicId, p_xp: xpGained, p_won: won })
      .then(({ error }) => error && console.warn("[quizclash] award_xp failed", error.message));
  }
  return { before, after };
}

/** Pulls server progress and keeps the higher value per topic (local wins ties). */
export async function syncProgressFromServer(uid: string | null) {
  const sb = getSupabase();
  if (!sb || !uid) return;
  const { data, error } = await sb.from("topic_progress").select("topic_id, xp, matches, wins").eq("user_id", uid);
  if (error || !data) return;
  const local = { ...read() };
  let changed = false;
  for (const row of data as { topic_id: string; xp: number; matches: number; wins: number }[]) {
    const cur = local[row.topic_id] ?? EMPTY;
    if (row.xp > cur.xp) {
      local[row.topic_id] = { xp: row.xp, matches: row.matches, wins: row.wins };
      changed = true;
    }
  }
  if (changed) write(local);
}
