import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText } from "ai";
import { z } from "zod";

const VERIFIED_THRESHOLD = 0.8;

const IncomingNewsSchema = z.object({
  category: z.enum([
    "Global",
    "India",
    "AI",
    "Technology",
    "Startup",
    "Business",
    "Government Policies",
    "Economic News",
    "Other",
  ]),
  headline: z.string().min(1),
  summary: z.string().min(1),
  sourceName: z.string().min(1),
  sourceUrl: z.string().url(),
  publishedAt: z.string().datetime(),
  corroboratingSources: z
    .array(
      z.object({
        name: z.string().min(1),
        url: z.string().url(),
        excerpt: z.string().min(1),
      }),
    )
    .min(1),
});

export type IncomingNews = z.infer<typeof IncomingNewsSchema>;

const VerificationSchema = z.object({
  reliable: z.boolean(),
  confidence: z.number().min(0).max(1),
  notes: z.string(),
  headlineEnglish: z.string(),
  headlineHindi: z.string(),
  headlineHinglish: z.string(),
  summaryEnglish: z.string(),
  summaryHindi: z.string(),
  summaryHinglish: z.string(),
});

/**
 * Trusted ingestion code can call this server-only function. Items are stored
 * only after Gemini confirms the source evidence above the reliability bar.
 * Groq failover is intentionally deferred until a Groq connection is added.
 */
export async function verifyAndStoreDailyBriefItem(rawItem: unknown) {
  const item = IncomingNewsSchema.parse(rawItem);
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("News verification is not configured.");

  const gateway = createOpenAICompatible({
    name: "lovable",
    baseURL: "https://ai.gateway.lovable.dev/v1",
    headers: {
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "vercel-ai-sdk",
    },
  });

  const result = await generateText({
    model: gateway("google/gemini-3.8-flash"),
    prompt: `Verify this news item using only the supplied source evidence. Assess source credibility, cross-reference the central claims, and reject unsupported or conflicting claims. Produce concise faithful translations; do not add facts.

Return only a valid JSON object with exactly these keys: reliable (boolean), confidence (number from 0 to 1), notes (string), headlineEnglish (string), headlineHindi (string), headlineHinglish (string), summaryEnglish (string), summaryHindi (string), summaryHinglish (string). Do not use markdown.

News item:
${JSON.stringify(item)}`,
  });
  const cleaned = result.text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return { stored: false, confidence: 0 };
  }
  const verifiedResult = VerificationSchema.safeParse(parsed);
  if (!verifiedResult.success) return { stored: false, confidence: 0 };
  const verdict = verifiedResult.data;

  if (!verdict.reliable || verdict.confidence < VERIFIED_THRESHOLD) {
    return { stored: false, confidence: verdict.confidence };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("daily_brief_items")
    .insert({
      category: item.category,
      headline_english: verdict.headlineEnglish,
      headline_hindi: verdict.headlineHindi,
      headline_hinglish: verdict.headlineHinglish,
      summary_english: verdict.summaryEnglish,
      summary_hindi: verdict.summaryHindi,
      summary_hinglish: verdict.summaryHinglish,
      source_name: item.sourceName,
      source_url: item.sourceUrl,
      published_at: item.publishedAt,
      reliability_score: verdict.confidence,
      verification_notes: verdict.notes,
      verified: true,
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return { stored: true, id: data.id, confidence: verdict.confidence };
}