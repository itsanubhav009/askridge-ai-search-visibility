import Link from "next/link"
import { Logo } from "./logo"

const LINKS = [
  { href: "/samples", label: "Sample reports" },
  { href: "/how-it-works", label: "How it works" },
]

export function Header() {
  return (
    <header className="border-b-2 border-ink bg-paper">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="brut-press -mx-1 inline-flex items-center rounded-none px-1 py-1" aria-label="Askridge home">
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-3">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center px-2 text-sm font-semibold underline-offset-4 hover:underline sm:px-3 sm:text-base"
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/check"
            className="brut-press inline-flex min-h-11 items-center border-2 border-ink bg-blue px-3 text-sm font-semibold text-white shadow-brut-xs hover:bg-blue-deep sm:px-4 sm:text-base"
          >
            Run a check
          </Link>
        </nav>
      </div>
    </header>
  )
}
