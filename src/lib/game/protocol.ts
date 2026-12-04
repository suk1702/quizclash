import type { Answer, MatchDifficulty, PlayerInfo, Question, Role } from "./types.ts";

/** Every message carries the sender's player id in `from`. Optional `to` targets one peer. */
interface Base {
  from: string;
  to?: string;
}

export type Msg = Base &
  (
    | { t: "hello"; player: PlayerInfo; role: Role }
    | { t: "lobby"; hostId: string; topicId: string; difficulty: MatchDifficulty; players: PlayerInfo[] }
    /** Guest -> host: questions the guest has already seen for this topic, so they aren't repeated. */
    | { t: "seen"; topicId: string; entries: [string, number][] }
    | { t: "full" }
    | { t: "start"; matchId: string; topicId: string; difficulty: MatchDifficulty; questions: Question[] }
    | { t: "round"; matchId: string; round: number }
    | { t: "answer"; matchId: string; round: number; answer: Answer }
    | { t: "reveal"; matchId: string; round: number; answers: Record<string, Answer> }
    | { t: "end"; matchId: string }
    | { t: "rematch" }
    | { t: "bye" }
  );

export type MsgOf<T extends Msg["t"]> = Extract<Msg, { t: T }>;

/** Distributes Omit over the union so per-variant fields survive. */
export type Outgoing = Msg extends infer M ? (M extends Msg ? Omit<M, "from"> : never) : never;
