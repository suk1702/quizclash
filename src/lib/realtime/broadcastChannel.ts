import type { Msg } from "../game/protocol.ts";
import { Emitter, type Transport } from "./transport.ts";

/**
 * Local fallback when Supabase isn't configured: rooms work between tabs of the
 * same browser, so the whole invite flow can be tested on one machine.
 */
export class BroadcastChannelTransport implements Transport {
  readonly kind = "local-tabs" as const;
  readonly ready = Promise.resolve();
  private channel: BroadcastChannel;
  private emitter = new Emitter<Msg>();
  private onUnload = () => this.channel.postMessage({ t: "bye", from: this.selfId } satisfies Msg);

  private selfId: string;

  constructor(code: string, selfId: string) {
    this.selfId = selfId;
    this.channel = new BroadcastChannel(`quizclash:${code}`);
    this.channel.onmessage = (e: MessageEvent<Msg>) => this.emitter.emit(e.data);
    window.addEventListener("pagehide", this.onUnload);
  }
  send(msg: Msg) {
    this.channel.postMessage(msg);
  }
  subscribe(listener: (msg: Msg) => void) {
    return this.emitter.on(listener);
  }
  close() {
    window.removeEventListener("pagehide", this.onUnload);
    this.onUnload();
    this.channel.close();
    this.emitter.clear();
  }
}
