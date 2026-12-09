import { scoreBand } from "@/lib/score"
import { cn } from "@/lib/utils"

const BLOCKS = 20

export function ScoreDial({ total, size = "md", className }: { total: number; size?: "sm" | "md" | "lg"; className?: string }) {
  const filled = Math.round((total / 100) * BLOCKS)
  const band = scoreBand(total)
  const tone = total >= 70 ? "bg-lime" : total >= 40 ? "bg-yellow" : "bg-coral"
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-end gap-3">
        <p
          className={cn(
            "font-display font-bold tabular-nums",
            size === "lg" ? "text-7xl leading-none sm:text-8xl" : size === "md" ? "text-5xl leading-none" : "text-3xl leading-none",
          )}
        >
          {total}
          <span className={cn("text-ink-soft", size === "lg" ? "text-3xl" : "text-xl")}>/100</span>
        </p>
        <p className={cn("pb-1 font-mono font-bold tracking-[0.14em] uppercase", size === "lg" ? "text-base" : "text-xs")}>{band.label}</p>
      </div>
      <div className="flex gap-[3px] border-2 border-ink bg-paper p-[3px]" role="img" aria-label={`Visibility score ${total} out of 100: ${band.label}`}>
        {Array.from({ length: BLOCKS }, (_, i) => (
          <span key={i} className={cn("h-3 flex-1", i < filled ? tone : "bg-paper-sunk", size === "lg" && "h-5")} />
        ))}
      </div>
    </div>
  )
}
