import Link from "next/link"
import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-start gap-5 px-4 py-24 sm:px-6">
      <p className="font-mono text-sm font-bold tracking-[0.2em] uppercase">404</p>
      <h1 className="text-4xl font-bold sm:text-5xl">That page is not here.</h1>
      <p className="text-lg text-ink-soft">The link may be old, or the report may have been run in a different browser.</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/">
          <Button variant="primary">Back to the start</Button>
        </Link>
        <Link href="/samples">
          <Button variant="plain">Open a sample report</Button>
        </Link>
      </div>
    </div>
  )
}
