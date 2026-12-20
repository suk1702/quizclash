"use client";
// Saves finished games (in the browser, and in Supabase when online) and loads
// them back for the history list, the friends leaderboard and badges.
import { useSyncExternalStore } from "react";
import { mergeRecords, type GameRecord } from "./game/record";
import { getSupabase } from "./supabase";

const KEY = "qc-history";
const MAX_LOCAL = 300;
const listeners = new Set<() => void>();
let cache: GameRecord[] | null = null;

function readLocal(): GameRecord[] {
  if (cache) return cache;
  try {
    const raw = typeof window === "undefined" ? null : localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as GameRecord[]) : [];
    cache = Array.isArray(parsed) ? mergeRecords(parsed) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function writeLocal(list: GameRecord[]) {
  cache = list.slice(0, MAX_LOCAL);
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* storage full or blocked: keep the in-memory copy */
  }
  listeners.forEach((l) => l());
}

/** This browser's own games, newest first. */
export function getMyRecords(): GameRecord[] {
  return readLocal();
}

const EMPTY: GameRecord[] = [];
export function useMyRecords(): GameRecord[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    readLocal,
    () => EMPTY,
  );
}

/** Saves a finished game once (re-renders and repeat calls are ignored). */
export function saveRecord(record: GameRecord, uid: string | null) {
  const list = readLocal();
  if (list.some((r) => r.id === record.id)) return;
  writeLocal(mergeRecords([record], list));
  const sb = getSupabase();
  if (!sb || !uid) return;
  void sb
    .from("game_records")
    .upsert({ id: record.id, player_uid: uid, record, played_at: new Date(record.playedAt).toISOString() }, { onConflict: "id,player_uid", ignoreDuplicates: true })
    .then(({ error }) => error && console.warn("[quizclash] history save failed:", error.message));
}

export interface LoadedHistory {
  /** Games this player was in (this browser + their Supabase copies). */
  mine: GameRecord[];
  /** Every game visible to this player: theirs plus their friends' games. */
  all: GameRecord[];
  online: boolean;
}

/**
 * Loads the history. Online, Supabase returns this player's games and those of
 * everyone they've played with (row-level security decides who counts as a friend).
 */
export async function loadHistory(uid: string | null): Promise<LoadedHistory> {
  const local = readLocal();
  const sb = getSupabase();
  if (!sb || !uid) return { mine: local, all: local, online: false };
  try {
    const { data, error } = await sb
      .from("game_records")
      .select("player_uid, record")
      .order("played_at", { ascending: false })
      .limit(1000);
    if (error || !data) {
      if (error) console.warn("[quizclash] Couldn't load friends' games:", error.message);
      return { mine: local, all: local, online: false };
    }
    const own = data.filter((r) => r.player_uid === uid).map((r) => r.record as GameRecord);
    const others = data.filter((r) => r.player_uid !== uid).map((r) => r.record as GameRecord);
    const mine = mergeRecords(local, own);
    // Pull games saved from this account elsewhere (e.g. after clearing the browser) back into local storage.
    if (own.some((r) => !local.some((l) => l.id === r.id))) writeLocal(mine);
    return { mine, all: mergeRecords(mine, others), online: true };
  } catch {
    return { mine: local, all: local, online: false };
  }
}
