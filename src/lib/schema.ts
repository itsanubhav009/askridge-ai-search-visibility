import { z } from "zod"
import { MODEL_IDS } from "./types"

export const businessSchema = z.object({
  name: z.string().trim().min(2, "Enter the business name.").max(80),
  city: z.string().trim().min(2, "Enter the town or city.").max(60),
  category: z.string().trim().min(3, "Enter what the business does, for example 'dentist'.").max(60),
  website: z.string().trim().min(4, "Enter the website address.").max(200),
})

const sentimentSchema = z.enum(["positive", "neutral", "negative", "none"])
const intentSchema = z.enum(["discovery", "comparison", "urgent", "price", "trust"])
const modelSchema = z.enum(MODEL_IDS)

export const answerSchema = z.object({
  modelId: modelSchema,
  mentioned: z.boolean(),
  position: z.number().int().positive().nullable(),
  namedCount: z.number().int().nonnegative(),
  sentiment: sentimentSchema,
  competitors: z.array(z.string().max(80)).max(20),
  sources: z.array(z.string().max(120)).max(30),
  excerpt: z.string().max(400),
  error: z.string().max(200).optional(),
})

export const reportSchema = z.object({
  id: z.string().min(3).max(80),
  createdAt: z.string().min(10).max(40),
  mode: z.enum(["demo", "live"]),
  business: businessSchema,
  models: z.array(modelSchema).max(4),
  questions: z
    .array(
      z.object({
        id: z.string().max(20),
        question: z.string().max(200),
        intent: intentSchema,
        results: z.array(answerSchema).max(4),
      }),
    )
    .max(16),
  site: z.object({
    url: z.string().max(300),
    fetched: z.boolean(),
    note: z.string().max(300),
    checks: z
      .array(
        z.object({
          id: z.enum(["jsonld", "meta", "faq", "nap"]),
          label: z.string().max(80),
          status: z.enum(["pass", "warn", "fail", "unknown"]),
          detail: z.string().max(400),
        }),
      )
      .max(4),
  }),
  score: z.object({
    total: z.number().min(0).max(100),
    parts: z.record(z.string(), z.number()),
    points: z.record(z.string(), z.number()),
  }),
  fixes: z
    .array(
      z.object({
        id: z.string().max(40),
        title: z.string().max(160),
        why: z.string().max(600),
        how: z.string().max(600),
        impact: z.enum(["high", "medium", "low"]),
        effort: z.enum(["quick", "medium", "project"]),
        points: z.number(),
      }),
    )
    .max(10),
  competitors: z.array(z.object({ name: z.string().max(80), mentions: z.number(), share: z.number() })).max(30),
  questionSource: z.enum(["claude", "template"]),
})
