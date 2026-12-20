import type { Answer, GameMode, MatchDifficulty, PlayerInfo, PowerId, Question, Role } from "./types.ts";

/** Every message carries the sender's player id in `from`. Optional `to` targets one peer. */
interface Base {
  from: string;
  to?: string;
}

export type Msg = Base &
  (
    | { t: "hello"; player: PlayerInfo; role: Role }
    | {
        t: "lobby";
        hostId: string;
        topicId: string;
        difficulty: MatchDifficulty;
        players: PlayerInfo[];
        mode?: GameMode;
        /** Quiz night: number of 7-question rounds. */
        sets?: number;
      }
    /**
     * Guest -> host: questions the guest has already seen, so they aren't repeated.
     * topicId "*" means the entries cover every topic.
     */
    | { t: "seen"; topicId: string; entries: [string, number][] }
    | { t: "full" }
    /** Quiz night, host -> all: `pickerId` chooses the topic for round `set`. */
    | { t: "pick"; set: number; pickerId: string; deadlineMs: number }
    /** Quiz night, picker -> host: the chosen topic. */
    | { t: "choose"; set: number; topicId: string }
    | { t: "start"; matchId: string; topicId: string; difficulty: MatchDifficulty; questions: Question[]; set?: number }
    | { t: "round"; matchId: string; round: number }
    | { t: "answer"; matchId: string; round: number; answer: Answer }
    | { t: "reveal"; matchId: string; round: number; answers: Record<string, Answer> }
    /** A player used a power-up. `atMs` is time since the question started, on their clock. */
    | { t: "power"; matchId: string; round: number; power: PowerId; atMs: number }
    /** Host -> all: the game ended in a tie for first, so `players` play sudden-death question `round`. */
    | { t: "sudden"; matchId: string; round: number; question: Question; players: string[] }
    | { t: "end"; matchId: string; sudden?: SuddenResult | null }
    | { t: "rematch" }
    | { t: "bye" }
  );

/** Outcome of a sudden-death tie-break: who was tied, and who won it (null = shared win). */
export interface SuddenResult {
  players: string[];
  winner: string | null;
}

export type MsgOf<T extends Msg["t"]> = Extract<Msg, { t: T }>;

/** Distributes Omit over the union so per-variant fields survive. */
export type Outgoing = Msg extends infer M ? (M extends Msg ? Omit<M, "from"> : never) : never;
