import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"

export const buttonStyles = cva(
  "brut-press inline-flex items-center justify-center gap-2 border-2 border-ink font-semibold tracking-tight disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none",
  {
    variants: {
      variant: {
        primary: "bg-yellow text-ink shadow-brut hover:bg-yellow-deep",
        accent: "bg-blue text-white shadow-brut hover:bg-blue-deep",
        plain: "bg-paper text-ink shadow-brut hover:bg-paper-sunk",
        quiet: "bg-transparent text-ink border-transparent shadow-none underline underline-offset-4 hover:bg-paper-sunk",
      },
      size: {
        sm: "min-h-11 px-3 text-sm",
        md: "min-h-12 px-5 text-base",
        lg: "min-h-14 px-7 text-lg",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
)

type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonStyles>

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonStyles({ variant, size }), className)} {...props} />
}
