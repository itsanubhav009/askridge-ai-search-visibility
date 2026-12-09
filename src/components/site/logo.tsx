import { cn } from "@/lib/utils"

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" className="shrink-0">
        <rect x="1" y="1" width="32" height="32" fill="#FFE14D" stroke="#0A0A0A" strokeWidth="2" />
        <path d="M5 25 L13 11 L19 21 L23 15 L29 25" fill="none" stroke="#0A0A0A" strokeWidth="2.5" strokeLinejoin="miter" />
        <circle cx="23" cy="15" r="3" fill="#2D5BFF" stroke="#0A0A0A" strokeWidth="2" />
      </svg>
      <span className="font-display text-xl font-bold tracking-tight">Askridge</span>
    </span>
  )
}
