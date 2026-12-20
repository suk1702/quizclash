"use client";
import { useSyncExternalStore } from "react";
import { safeGet, safeSet } from "./profile.ts";

/** Tiny synthesized sound effects via the Web Audio API (no audio files). */
let ctx: AudioContext | null = null;
let muted: boolean | null = null;
const listeners = new Set<() => void>();

function isMuted(): boolean {
  if (muted === null) muted = typeof window !== "undefined" && safeGet(localStorage, "qc-muted") === "1";
  return muted;
}
export function setMuted(v: boolean) {
  muted = v;
  safeSet(localStorage, "qc-muted", v ? "1" : "0");
  listeners.forEach((l) => l());
}
export function useMuted(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    isMuted,
    () => false,
  );
}

function audio(): AudioContext | null {
  if (typeof window === "undefined" || isMuted()) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Call from a user gesture so mobile browsers allow audio later. */
export function unlockAudio() {
  audio();
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.18, slideTo?: number) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  tick(urgent = false) {
    tone(urgent ? 1320 : 980, 0, 0.05, "square", urgent ? 0.07 : 0.04);
  },
  power() {
    tone(520, 0, 0.08, "sine", 0.14);
    tone(780, 0.06, 0.08, "sine", 0.14);
    tone(1170, 0.12, 0.14, "sine", 0.12);
  },
  freeze() {
    tone(1800, 0, 0.25, "sine", 0.08, 900);
  },
  tap() {
    tone(620, 0, 0.07, "triangle", 0.12);
  },
  correct() {
    tone(660, 0, 0.12, "triangle", 0.2);
    tone(990, 0.1, 0.22, "triangle", 0.2);
  },
  wrong() {
    tone(220, 0, 0.3, "sawtooth", 0.12, 110);
  },
  roundStart() {
    tone(440, 0, 0.1, "sine", 0.12);
    tone(660, 0.08, 0.14, "sine", 0.12);
  },
  double() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.16, "square", 0.08));
  },
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.3, "triangle", 0.2));
  },
  lose() {
    [392, 330, 262].forEach((f, i) => tone(f, i * 0.16, 0.32, "sine", 0.16));
  },
};
