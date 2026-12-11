import type { PlayerInfo } from "./game/types";

/** Colours for other players; the first matches the 1v1 opponent colour. */
const PALETTE = ["#f472b6", "#a3e635", "#fbbf24", "#c084fc", "#fb923c", "#2dd4bf"];

/** You are always blue; everyone else gets a stable colour by join order. */
export function playerColor(players: PlayerInfo[], id: string | undefined, selfId: string): string {
  if (id === selfId) return "var(--color-me)";
  const idx = players.filter((p) => p.id !== selfId).findIndex((p) => p.id === id);
  return PALETTE[Math.max(0, idx) % PALETTE.length];
}
