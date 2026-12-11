"use client";
import { useSyncExternalStore } from "react";

const NAME_KEY = "qc-name";
const listeners = new Set<() => void>();

function safeGet(storage: Storage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function safeSet(storage: Storage | undefined, key: string, value: string) {
  try {
    storage?.setItem(key, value);
  } catch {
    /* private mode etc. */
  }
}

export function getName(): string {
  return typeof window === "undefined" ? "" : safeGet(localStorage, NAME_KEY) ?? "";
}

export function setName(name: string) {
  safeSet(localStorage, NAME_KEY, name.trim().slice(0, 18));
  listeners.forEach((l) => l());
}

export function useName(): string {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    getName,
    () => "",
  );
}

/**
 * Per-tab player id for matches. Two tabs in one browser are two players,
 * which makes local testing possible.
 */
export function getClientId(): string {
  let id = safeGet(sessionStorage, "qc-client-id");
  if (!id) {
    id = `p-${crypto.randomUUID().slice(0, 8)}`;
    safeSet(sessionStorage, "qc-client-id", id);
  }
  return id;
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function makeRoomCode(length = 5): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}
export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
}

/** Marks this tab as the creator (host) of a room, remembering its settings. */
export function markHost(code: string, topicId: string, difficulty: string, mode: "duel" | "night" = "duel") {
  safeSet(sessionStorage, `qc-host-${code}`, JSON.stringify({ topicId, difficulty, mode }));
}
/** The room's settings if this tab created it, else null (we're a guest). */
export function hostedRoom(code: string): { topicId: string; difficulty: string; mode: string } | null {
  const raw = safeGet(sessionStorage, `qc-host-${code}`);
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as { topicId?: string; difficulty?: string; mode?: string };
    return { topicId: String(v.topicId ?? ""), difficulty: String(v.difficulty ?? "mixed"), mode: String(v.mode ?? "duel") };
  } catch {
    return { topicId: raw, difficulty: "mixed", mode: "duel" }; // older format: just the topic
  }
}

export { safeGet, safeSet };
