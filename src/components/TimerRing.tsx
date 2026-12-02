import { QUESTION_MS } from "@/lib/game/types";

export function TimerRing({ remainingMs, size = 64 }: { remainingMs: number; size?: number }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, remainingMs / QUESTION_MS));
  const secs = Math.ceil(remainingMs / 1000);
  const color = secs <= 3 ? "#ef4444" : secs <= 6 ? "#f59e0b" : "#22c55e";
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }} role="timer" aria-label={`${secs} seconds left`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.12)" strokeWidth={6} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: "stroke-dashoffset 120ms linear, stroke 300ms" }}
        />
      </svg>
      <span className={`absolute text-2xl font-black tabular-nums ${secs <= 3 ? "text-red-400" : ""}`}>{secs}</span>
    </div>
  );
}
