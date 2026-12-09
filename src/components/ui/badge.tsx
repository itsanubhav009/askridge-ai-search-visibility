import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"

const badgeStyles = cva("inline-flex items-center gap-1.5 border-2 border-ink px-2 py-0.5 font-mono text-[0.68rem] font-bold tracking-[0.1em] uppercase", {
  variants: {
    tone: {
      yellow: "bg-yellow text-ink",
      blue: "bg-blue text-white",
      lime: "bg-lime text-ink",
      coral: "bg-coral text-ink",
      paper: "bg-paper text-ink",
      ink: "bg-ink text-paper",
    },
  },
  defaultVariants: { tone: "paper" },
})

export function Badge({ className, tone, ...props }: ComponentProps<"span"> & VariantProps<typeof badgeStyles>) {
  return <span className={cn(badgeStyles({ tone }), className)} {...props} />
}
