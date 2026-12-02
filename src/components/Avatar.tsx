import type { PlayerInfo } from "@/lib/game/types";

export function Avatar({ player, color, size = 44 }: { player?: PlayerInfo; color: string; size?: number }) {
  const initial = player?.isBot ? "🤖" : (player?.name?.trim()[0] ?? "?").toUpperCase();
  return (
    <div
      className="grid shrink-0 place-items-center rounded-full font-black text-ink shadow-lg"
      style={{ width: size, height: size, background: color, fontSize: size * 0.42, boxShadow: `0 0 0 3px ${color}55` }}
      aria-hidden
    >
      {initial}
    </div>
  );
}
