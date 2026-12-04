"use client";
import type { SeenMap } from "./game/selection";
import { safeGet, safeSet } from "./profile";
import { getSupabase } from "./supabase";

/**
 * Which questions this player has seen, per topic (question id -> last seen,
 * epoch ms). Stored in the browser and, when signed in, in Supabase.
 */
const KEY = "qc-seen-v1";
type Store = Record<string, SeenMap>;
let cache: Store | null = null;

function read(): Store {
  if (cache) return cache;
  if (typeof window === "undefined") return {};
  try {
    cache = JSON.parse(safeGet(localStorage, KEY) ?? "{}") as Store;
  } catch {
    cache = {};
  }
  return cache;
}
function write(next: Store) {
  cache = next;
  safeSet(localStorage, KEY, JSON.stringify(next));
}

export function getSeen(topicId: string): SeenMap {
  return read()[topicId] ?? {};
}

export function markSeen(topicId: string, questionIds: string[], uid: string | null) {
  if (!questionIds.length) return;
  const now = Date.now();
  const store = read();
  const topic = { ...(store[topicId] ?? {}) };
  for (const id of questionIds) topic[id] = now;
  write({ ...store, [topicId]: topic });

  const sb = getSupabase();
  if (sb && uid) {
    const seenAt = new Date(now).toISOString();
    void sb
      .from("seen_questions")
      .upsert(questionIds.map((id) => ({ user_id: uid, question_id: id, topic_id: topicId, seen_at: seenAt })))
      .then(({ error }) => error && console.warn("[quizclash] Saving seen questions failed:", error.message));
  }
}

/** Pulls the player's seen history from Supabase and merges it in (newest wins). */
export async function syncSeenFromServer(uid: string | null) {
  const sb = getSupabase();
  if (!sb || !uid) return;
  const { data, error } = await sb
    .from("seen_questions")
    .select("question_id, topic_id, seen_at")
    .eq("user_id", uid)
    .order("seen_at", { ascending: false })
    .limit(1000);
  if (error || !data) return;
  const store = { ...read() };
  for (const r of data as { question_id: string; topic_id: string; seen_at: string }[]) {
    const t = Date.parse(r.seen_at);
    const topic = (store[r.topic_id] = { ...(store[r.topic_id] ?? {}) });
    if (!(r.question_id in topic) || t > topic[r.question_id]) topic[r.question_id] = t;
  }
  write(store);
}
