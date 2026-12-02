import type { Msg } from "../game/protocol.ts";

/**
 * Minimal pub/sub channel for a single room. Implementations: Supabase Realtime
 * (online), BroadcastChannel (same-browser tabs), and an in-memory loopback (bot).
 * `send` never echoes back to the sender.
 */
export interface Transport {
  readonly kind: "supabase" | "local-tabs" | "loopback";
  send(msg: Msg): void;
  subscribe(listener: (msg: Msg) => void): () => void;
  /** Resolves once the transport can deliver messages. */
  ready: Promise<void>;
  close(): void;
}

export class Emitter<T> {
  private listeners = new Set<(v: T) => void>();
  on(fn: (v: T) => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }
  emit(v: T) {
    for (const fn of [...this.listeners]) fn(v);
  }
  clear() {
    this.listeners.clear();
  }
}
