import Link from "next/link"
import { SITE } from "@/lib/site"

export function Footer() {
  return (
    <footer className="mt-20 border-t-2 border-ink bg-paper-sunk">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="font-display text-lg font-bold">Askridge</p>
          <p className="mt-2 max-w-sm text-sm text-ink-soft">
            A visibility check for the answers people get instead of a search results page. Nothing here is a ranking guarantee: AI answers
            change, and a report is a snapshot of one moment.
          </p>
        </div>
        <nav aria-label="Product" className="text-sm">
          <p className="font-mono text-[0.68rem] font-bold tracking-[0.14em] uppercase">Product</p>
          <ul className="mt-3 space-y-2">
            <li>
              <Link href="/check" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
                Run a check
              </Link>
            </li>
            <li>
              <Link href="/samples" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
                Sample reports
              </Link>
            </li>
            <li>
              <Link href="/how-it-works" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
                How the score works
              </Link>
            </li>
          </ul>
        </nav>
        <div className="text-sm">
          <p className="font-mono text-[0.68rem] font-bold tracking-[0.14em] uppercase">Studio</p>
          <p className="mt-3">
            <a href={SITE.studioUrl} className="inline-flex min-h-11 items-center underline underline-offset-4">
              booleanworks.com
            </a>
          </p>
        </div>
      </div>
      <div className="border-t-2 border-ink px-4 py-4 text-center text-sm sm:px-6">
        <p>
          Askridge is a Boolean Works product ·{" "}
          <a href={SITE.studioUrl} className="underline underline-offset-4">
            booleanworks.com
          </a>
        </p>
      </div>
    </footer>
  )
}
