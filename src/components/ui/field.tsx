import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"

type FieldProps = ComponentProps<"input"> & {
  label: string
  hint?: string
  error?: string
}

export function Field({ label, hint, error, id, className, ...props }: FieldProps) {
  const inputId = id ?? props.name ?? label.toLowerCase().replace(/\s+/g, "-")
  const hintId = hint ? `${inputId}-hint` : undefined
  const errorId = error ? `${inputId}-error` : undefined
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="font-mono text-[0.7rem] font-bold tracking-[0.14em] uppercase">
        {label}
      </label>
      <input
        id={inputId}
        className={cn(
          "w-full border-2 border-ink bg-paper px-3 py-2.5 text-base shadow-brut-xs placeholder:text-ink-soft focus-visible:shadow-brut",
          error && "bg-coral/15",
          className,
        )}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {hint ? (
        <p id={hintId} className="text-sm text-ink-soft">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="font-mono text-sm font-bold text-ink">
          {error}
        </p>
      ) : null}
    </div>
  )
}
