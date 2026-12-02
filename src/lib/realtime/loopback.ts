import type { Msg } from "../game/protocol.ts";
import { Emitter, type Transport } from "./transport.ts";

class LoopbackTransport implements Transport {
  readonly kind = "loopback" as const;
  readonly ready = Promise.resolve();
  readonly inbox = new Emitter<Msg>();
  peer: LoopbackTransport | null = null;
  private closed = false;
  private latencyMs: number;
  constructor(latencyMs: number) {
    this.latencyMs = latencyMs;
  }

  send(msg: Msg) {
    const peer = this.peer;
    if (this.closed || !peer) return;
    // Clone to mimic a real network boundary.
    const copy = JSON.parse(JSON.stringify(msg)) as Msg;
    setTimeout(() => !peer.closed && peer.inbox.emit(copy), this.latencyMs);
  }
  subscribe(listener: (msg: Msg) => void) {
    return this.inbox.on(listener);
  }
  close() {
    this.closed = true;
    this.inbox.clear();
  }
}

/** Two in-memory transports wired to each other (used for Play vs Bot and tests). */
export function createLoopbackPair(latencyMs = 30): [Transport, Transport] {
  const a = new LoopbackTransport(latencyMs);
  const b = new LoopbackTransport(latencyMs);
  a.peer = b;
  b.peer = a;
  return [a, b];
}
