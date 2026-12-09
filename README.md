# Askridge

See whether AI answers name your business — across Claude, ChatGPT, Gemini and Perplexity — and what to fix first.

**Live:** https://askridge-ai-search-visibility.vercel.app

![Askridge cover](screenshots/cover.png)

## What it does

- Writes the ten questions a customer actually types before spending money in a category and city, two for each of five intents: discovery, comparison, urgent, price and trust. Claude writes the set when an Anthropic key is present; otherwise a standard set is used.
- Puts each question to every model that has a key, through four separate adapters. No model is simulated, and the report names the ones that were asked.
- Reads each answer by rule: was the business named, at what position in the list, in what tone, which competitors appeared instead, and which sources were cited.
- Fetches the business's own site once and checks four things in the HTML it gets back — LocalBusiness JSON-LD, the title and description, question-and-answer content, and name/address/phone as selectable text.
- Scores visibility from 0 to 100 from five weighted parts, every one of them printed with the marks it earned so the total can be checked by hand.
- Builds a prioritised fix list where each item points at a failed check or a question that came back empty, with the headroom it can recover.
- Streams the run as it happens over NDJSON, so the progress panel reports real stages rather than an animated guess.
- Downloads the whole report as a three-page PDF, and shares it as a link that carries the report in the URL fragment — no account, no database, nothing stored on a server.
- Ships three complete sample reports for fictional businesses, so the full output can be read with no keys connected.

## Screens

| | |
|---|---|
| ![Landing](screenshots/desktop-home.png) | ![Report](screenshots/desktop-report.png) |
| ![Fix list](screenshots/desktop-report-fixes.png) | ![Questions](screenshots/desktop-report-questions.png) |
| ![Running](screenshots/desktop-running.png) | ![Method](screenshots/desktop-how-it-works.png) |

Mobile: ![Mobile report](screenshots/mobile-report.png)

Walkthrough: [`screenshots/walkthrough.webm`](screenshots/walkthrough.webm)

## Stack

- Next.js 16.5 (App Router, Cache Components, Partial Prefetching), React 19.3, TypeScript strict
- Tailwind CSS v4 with a hand-built neo-brutalist kit — shadcn-style components (cva + tailwind-merge), 2px ink borders, hard offset shadows, no gradients
- Space Grotesk and IBM Plex Mono via `next/font`
- Recharts for the per-model chart, `@react-pdf/renderer` for the PDF, Zod for every boundary, Lucide for icons
- `@anthropic-ai/sdk` for the Claude adapter; raw `fetch` for OpenAI, Gemini and Perplexity
- Playwright for the end-to-end tests, the screenshots and the walkthrough video

## Architecture

A run is a server-side async generator. It writes the question set, fetches the business's site, then asks every enabled provider one question at a time and yields each answer as it lands; the route handler turns those events into an NDJSON stream the browser reads line by line. Answer parsing, scoring and the fix list are pure functions with no I/O, which is why the three sample reports can be built by the same code at module load and why the formula on the site matches what the PDF prints. Nothing is persisted: live reports live in the visitor's browser, and a share link carries the report, gzipped, in the URL fragment.

```mermaid
flowchart TD
  A[Check form] -->|POST /api/run| B[Route handler]
  B --> C{Any provider key?}
  C -->|none| D[Questions + site audit only]
  C -->|one or more| E[runReport generator]
  E --> F[writeQuestions<br/>Claude or template]
  E --> G[auditSite<br/>real fetch, SSRF-guarded]
  E --> H[Provider adapters<br/>Anthropic · OpenAI · Gemini · Perplexity]
  H --> I[parseAnswer<br/>mention · position · tone · competitors · sources]
  I --> J[computeScore + buildFixes]
  J -->|NDJSON events| A
  A --> K[Report view]
  K -->|POST /api/pdf| L[react-pdf document]
  K -->|gzip + base64url| M["/r#payload share link"]
  N[Sample reports] --> J
  N --> K
```

## Run it

```bash
pnpm install
pnpm dev                      # http://localhost:3000

pnpm lint
pnpm typecheck
pnpm build && pnpm start --port 3950
pnpm test:e2e                 # Playwright, local
BASE_URL=https://askridge-ai-search-visibility.vercel.app pnpm test:e2e
pnpm shots                    # screenshots, cover images, walkthrough video
```

Copy `.env.example` to `.env.local` to connect models. With no keys set, the app runs in demo mode: the three sample reports work in full, and a live run still writes the question set and really fetches the site for the four on-page checks.

## Environment variables

| Variable | Turns on | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | The Claude adapter, and Claude-written question sets | Uses the web search tool so cited sources are real. Without it, the standard question set is used. |
| `ANTHROPIC_MODEL` | Which Claude model is called | Defaults to `claude-opus-5-5`. |
| `OPENAI_API_KEY` | The ChatGPT adapter | Responses API with the web search tool. |
| `OPENAI_MODEL` | Which OpenAI model is called | Defaults to `gpt-5.1`. |
| `GEMINI_API_KEY` | The Gemini adapter | Generative Language API with Google Search grounding. |
| `GEMINI_MODEL` | Which Gemini model is called | Defaults to `gemini-3-pro`. |
| `PERPLEXITY_API_KEY` | The Perplexity adapter | Chat Completions, citations read from the response. |
| `PERPLEXITY_MODEL` | Which Perplexity model is called | Defaults to `sonar-pro`. |
| `NEXT_PUBLIC_SITE_URL` | Canonical tags, the sitemap and share links | Defaults to the Vercel URL above. |

Live runs are capped at three a day per visitor address; with no keys, site-only runs are capped at twelve an hour. Both limits are per serverless instance and in memory — swap for Redis before putting real traffic through it.

## Lighthouse

Mobile, run against the live URL.

| Page | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| `/` | 100 | 100 | 100 | 100 |
| `/report/sample-harbour-row-dental` | 100 | 100 | 100 | 100 |
| `/check` | 100 | 100 | 100 | 100 |

Measured with Lighthouse 13.7 against the production URL, mobile preset. `/` and `/check` each needed a second run: the first returned 99 for performance and a timed-out `robots.txt` fetch, both from this machine's network rather than the page.

## Image credits

No stock photography is used. Every image in this repository is a screenshot of the app itself, composed by `scripts/shots.ts` and `scripts/cover.html`. The logo, the score meter and the device frames are hand-drawn SVG and CSS.

The businesses in the sample reports — Harbour Row Dental, Sable & Pine Interiors, Kerrigan Plumbing Co — and every competitor named alongside them are fictional, and the model answers in those reports are illustrative rather than captured from a live model. Every sample page says so. Claude, ChatGPT, Gemini and Perplexity are named only to describe which API each adapter calls; no third-party logo or interface is reproduced.

---

Built by Boolean Works — booleanworks.com — available for projects like this.
