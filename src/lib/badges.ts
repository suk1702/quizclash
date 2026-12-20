"use client";
import { TOPICS } from "./data/topics";
import { badgeStatus, type BadgeStatus } from "./game/badges";
import type { GameRecord } from "./game/record";
import { getMyRecords } from "./history";
import { safeGet, safeSet } from "./profile";
import { getTopicProgress } from "./progress";

const SEEN_KEY = "qc-badges-seen";

export function myBadges(records: GameRecord[] = getMyRecords()): BadgeStatus[] {
  const xp = Object.fromEntries(TOPICS.map((t) => [t.id, getTopicProgress(t.id).xp]));
  return badgeStatus(records, xp, TOPICS.map((t) => t.id));
}

/** Badges earned since the last call (each is reported once per browser). */
export function takeNewBadges(): BadgeStatus[] {
  let seen: string[] = [];
  try {
    seen = JSON.parse(safeGet(localStorage, SEEN_KEY) ?? "[]");
  } catch {
    /* ignore */
  }
  const earned = myBadges().filter((b) => b.earned);
  const fresh = earned.filter((b) => !seen.includes(b.id));
  if (fresh.length) safeSet(localStorage, SEEN_KEY, JSON.stringify(earned.map((b) => b.id)));
  return fresh;
}
