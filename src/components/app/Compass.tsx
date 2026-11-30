import { useRef } from "react";
import { Navigation2 } from "lucide-react";
import { cn } from "@/lib/utils";

const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);
const LABELS = [
  { deg: 0, label: "N" },
  { deg: 90, label: "L" },
  { deg: 180, label: "S" },
  { deg: 270, label: "O" },
];

/** Unwraps an angle so CSS transitions take the short way round (359° → 1° rotates 2°, not 358°). */
function useUnwrappedAngle(angle: number) {
  const ref = useRef<number | null>(null);
  if (ref.current === null) ref.current = angle;
  else {
    const current = ((ref.current % 360) + 360) % 360;
    const delta = ((angle - current + 540) % 360) - 180;
    ref.current += delta;
  }
  return ref.current;
}

/**
 * Compass dial: the ring rotates with the device heading (north stays north),
 * the arrow points at the car (bearing − heading).
 */
export function Compass({
  heading,
  bearing,
  arrived,
}: {
  heading: number;
  bearing: number | null;
  arrived: boolean;
}) {
  const dial = useUnwrappedAngle(-heading);
  const relative = useUnwrappedAngle(bearing === null ? 0 : bearing - heading);
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[19rem]">
      {arrived && (
        <span className="absolute inset-6 rounded-full bg-success/30 animate-pulse-ring" />
      )}
      {/* rotating dial */}
      <div
        className="absolute inset-0 rounded-full border border-border bg-card shadow-card transition-transform duration-300 ease-out"
        style={{ transform: `rotate(${dial}deg)` }}
      >
        <svg viewBox="0 0 200 200" className="absolute inset-0 size-full text-muted-foreground">
          {TICKS.map((d) => (
            <line
              key={d}
              x1="100"
              y1={d % 30 === 0 ? 8 : 10}
              x2="100"
              y2={d % 30 === 0 ? 18 : 14}
              stroke="currentColor"
              strokeWidth={d % 30 === 0 ? 1.6 : 0.8}
              strokeLinecap="round"
              opacity={d % 30 === 0 ? 0.9 : 0.45}
              transform={`rotate(${d} 100 100)`}
            />
          ))}
          {LABELS.map(({ deg, label }) => (
            <text
              key={label}
              x="100"
              y="36"
              textAnchor="middle"
              dominantBaseline="middle"
              transform={`rotate(${deg} 100 100)`}
              className={cn(
                "font-display text-[15px] font-bold",
                label === "N" ? "fill-destructive" : "fill-current",
              )}
            >
              {label}
            </text>
          ))}
        </svg>
      </div>

      {/* inner plate */}
      <div className="absolute inset-[22%] rounded-full bg-hero shadow-glow" />

      {/* arrow to the car */}
      <div
        className="absolute inset-0 flex items-center justify-center transition-transform duration-500 ease-out"
        style={{ transform: `rotate(${relative}deg)` }}
        role="img"
        aria-label={bearing === null ? "Aguardando posição" : "Seta apontando para o carro"}
      >
        <Navigation2
          className={cn(
            "size-24 drop-shadow-lg",
            arrived ? "fill-success text-success" : "fill-signal text-signal",
            bearing === null && "opacity-30",
          )}
          strokeWidth={1.25}
        />
      </div>
    </div>
  );
}
