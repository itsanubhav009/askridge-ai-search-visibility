"use client"

import { useSyncExternalStore } from "react"
import type { Report } from "./types"

const KEY = "askridge.reports.v1"
const MAX = 10

/**
 * Reports a visitor runs stay in their own browser. No account, no database,
 * and nothing to leak — the trade is that a report opens on the machine that
 * ran it, or through a share link that carries the data in the URL.
 */

type Listener = () => void
const listeners = new Set<Listener>()
let cache: Report[] | null = null

function read(): Report[] {
  if (cache) return cache
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(KEY)
    cache = raw ? (JSON.parse(raw) as Report[]) : []
  } catch {
    cache = []
  }
  return cache
}

function write(next: Report[]) {
  cache = next
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* private mode, or the quota is full: the report still works for this page */
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: Listener) {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) {
      cache = null
      listener()
    }
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

const EMPTY: Report[] = []

/** null on the server and on the first client render, so markup never disagrees. */
export function useSavedReports(): Report[] | null {
  return useSyncExternalStore(
    subscribe,
    () => read(),
    () => null,
  )
}

export function useSavedReport(id: string): Report | null | undefined {
  const reports = useSavedReports()
  if (reports === null) return undefined
  return reports.find((report) => report.id === id) ?? null
}

export function saveReport(report: Report) {
  const next = [report, ...read().filter((item) => item.id !== report.id)].slice(0, MAX)
  write(next)
}

export function removeReport(id: string) {
  write(read().filter((report) => report.id !== id))
}

export function clearReports() {
  write(EMPTY)
}
