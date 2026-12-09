import type { ComponentProps, ElementType } from "react"
import { cn } from "@/lib/utils"

export function Card({ className, as: Tag = "div", ...props }: ComponentProps<"div"> & { as?: ElementType }) {
  return <Tag className={cn("border-2 border-ink bg-paper text-ink shadow-brut", className)} {...props} />
}

export function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink px-4 py-3 sm:px-5", className)} {...props} />
}

export function CardTitle({ className, ...props }: ComponentProps<"h3">) {
  return <h3 className={cn("font-mono text-xs font-bold tracking-[0.14em] uppercase", className)} {...props} />
}

export function CardBody({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("px-4 py-4 sm:px-5 sm:py-5", className)} {...props} />
}
