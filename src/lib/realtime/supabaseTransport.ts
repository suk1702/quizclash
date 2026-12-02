import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { Msg } from "../game/protocol.ts";
import { Emitter, type Transport } from "./transport.ts";

/**
 * Supabase Realtime Broadcast for game messages + Presence to detect when a
 * peer disconnects (closes the tab, loses network).
 */
export class SupabaseTransport implements Transport {
  readonly kind = "supabase" as const;
  readonly ready: Promise<void>;
  private channel: RealtimeChannel;
  private emitter = new Emitter<Msg>();
  private queue: Msg[] = [];
  private subscribed = false;
  private onUnload = () => this.send({ t: "bye", from: this.selfId });

  private client: SupabaseClient;
  private selfId: string;

  constructor(client: SupabaseClient, code: string, selfId: string) {
    this.client = client;
    this.selfId = selfId;
    this.channel = client.channel(`room:${code}`, {
      config: { broadcast: { self: false }, presence: { key: selfId } },
    });
    this.channel
      .on("broadcast", { event: "msg" }, ({ payload }) => this.emitter.emit(payload as Msg))
      .on("presence", { event: "leave" }, ({ key }) => {
        if (key && key !== selfId) this.emitter.emit({ t: "bye", from: key });
      });

    this.ready = new Promise((resolve, reject) => {
      this.channel.subscribe(async (status, err) => {
        if (status === "SUBSCRIBED") {
          this.subscribed = true;
          await this.channel.track({ online_at: new Date().toISOString() });
          for (const m of this.queue.splice(0)) this.send(m);
          resolve();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          reject(err ?? new Error(`Realtime ${status}`));
        }
      });
    });
    window.addEventListener("pagehide", this.onUnload);
  }

  send(msg: Msg) {
    if (!this.subscribed) {
      this.queue.push(msg);
      return;
    }
    void this.channel.send({ type: "broadcast", event: "msg", payload: msg });
  }
  subscribe(listener: (msg: Msg) => void) {
    return this.emitter.on(listener);
  }
  close() {
    window.removeEventListener("pagehide", this.onUnload);
    if (this.subscribed) this.onUnload();
    this.emitter.clear();
    void this.client.removeChannel(this.channel);
  }
}
