import type { Msg } from "../game/protocol.ts";
import { Emitter, type Transport } from "./transport.ts";

class LoopbackTransport implements Transport {
  readonly kind = "loopback" as const;
  readonly ready = Promise.resolve();
  readonly inbox = new Emitter<Msg>();
  peers: LoopbackTransport[] = [];
  /** Hub mode: announce a "bye" to peers on close, like Supabase presence does. */
  byeOnClose = false;
  selfId: string | null = null;
  closed = false;
  private latencyMs: number;
  constructor(latencyMs: number) {
    this.latencyMs = latencyMs;
  }

  send(msg: Msg) {
    if (this.closed) return;
    if (!this.selfId) this.selfId = msg.from;
    for (const peer of this.peers) {
      // Clone to mimic a real network boundary.
      const copy = JSON.parse(JSON.stringify(msg)) as Msg;
      setTimeout(() => !peer.closed && peer.inbox.emit(copy), this.latencyMs);
    }
  }
  subscribe(listener: (msg: Msg) => void) {
    return this.inbox.on(listener);
  }
  close() {
    if (this.closed) return;
    if (this.byeOnClose && this.selfId) this.send({ t: "bye", from: this.selfId });
    this.closed = true;
    this.inbox.clear();
  }
}

/** Two in-memory transports wired to each other (used for Play vs Bot and tests). */
export function createLoopbackPair(latencyMs = 30): [Transport, Transport] {
  const a = new LoopbackTransport(latencyMs);
  const b = new LoopbackTransport(latencyMs);
  a.peers = [b];
  b.peers = [a];
  return [a, b];
}

/** `n` in-memory transports that all hear each other, like one room (tests). */
export function createLoopbackHub(n: number, latencyMs = 30): Transport[] {
  const all = Array.from({ length: n }, () => new LoopbackTransport(latencyMs));
  for (const t of all) {
    t.peers = all.filter((o) => o !== t);
    t.byeOnClose = true;
  }
  return all;
}
