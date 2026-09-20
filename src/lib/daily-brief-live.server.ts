// Server-only Daily Brief pipeline: ONE central sequential Tavily queue, then
// AI summarisation of ONLY the retrieved results. Keys never leave the server.

import { generateAiText, searchWeb, type TavilyResult } from "./provider-router.server";

export const BRIEF_CATEGORIES = [
  "Global",
  "India",
  "AI",
  "Technology",
  "Startup",
  "Business",
  "Government Policies",
  "Economic News",
  "Other",
] as const;

export type BriefCategory = (typeof BRIEF_CATEGORIES)[number];

export type BriefItem = {
  id: string;
  category: string;
  headline_english: string;
  headline_hindi: string;
  headline_hinglish: string;
  summary_english: string;
  summary_hindi: string;
  summary_hinglish: string;
  source_name: string;
  source_url: string;
  published_at: string;
};

export type BriefCategoryResult = {
  category: BriefCategory;
  status: "ok" | "empty" | "failed";
  message?: string;
  items: BriefItem[];
};

const QUEUE_DELAY_MS = 1_100; // free tier ~1 req/sec
const BACKOFF_MS = [2_000, 4_000, 8_000]; // max 3 retries
const NO_NEWS = "No verified news was found for this category at the moment.";
const FAILED = "Could not load this category right now.";

const QUERIES: Record<BriefCategory, string> = {
  Global: "most important global news today",
  India: "most important India news today",
  AI: "important artificial intelligence news today",
  Technology: "important technology news today",
  Startup: "important startup funding news today",
  Business: "important business news today",
  "Government Policies": "important government policy announcements today",
  "Economic News": "important economy and markets news today",
  Other: "other important world news today",
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function sourceName(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Source";
  }
}

/** One Tavily search with exponential backoff. Empty results are NOT a failure. */
async function searchWithRetry(
  query: string,
): Promise<{ ok: true; results: TavilyResult[] } | { ok: false }> {
  for (let attempt = 0; attempt <= BACKOFF_MS.length; attempt += 1) {
    try {
      const { results } = await searchWeb(query, { websiteMode: true });
      return { ok: true, results };
    } catch {
      const delay = BACKOFF_MS[attempt];
      if (delay === undefined) return { ok: false };
      await wait(delay);
    }
  }
  return { ok: false };
}

type AiItem = {
  headlineEnglish?: string;
  headlineHindi?: string;
  headlineHinglish?: string;
  summaryEnglish?: string;
  summaryHindi?: string;
  summaryHinglish?: string;
  sourceUrl?: string;
};

/** Summarises ONLY the supplied results. No outside knowledge allowed. */
async function summarise(
  category: BriefCategory,
  results: TavilyResult[],
): Promise<BriefItem[] | null> {
  const numbered = results
    .slice(0, 6)
    .map((result, index) => `[${index + 1}] title: ${result.title}\nurl: ${result.url}\ncontent: ${result.content}`)
    .join("\n\n");

  let text: string;
  try {
    const response = await generateAiText({
      system:
        "You summarise news strictly from the supplied search results. Never invent, guess, recall, or add any fact, story, headline, or source that is not present in the supplied results. Output valid JSON only, no markdown.",
      prompt: `Category: ${category}

From the search results below, produce up to 5 distinct news items. Use ONLY these results. Keep each summary to 2-3 sentences. Translate faithfully without adding facts.

Return JSON: {"items":[{"headlineEnglish":"","headlineHindi":"","headlineHinglish":"","summaryEnglish":"","summaryHindi":"","summaryHinglish":"","sourceUrl":"<exact url from the result you used>"}]}

Search results:
${numbered}`,
    });
    text = response.text;
  } catch {
    return null;
  }

  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  let parsed: { items?: AiItem[] };
  try {
    parsed = JSON.parse(cleaned) as { items?: AiItem[] };
  } catch {
    return null;
  }

  const allowed = new Set(results.map((result) => result.url));
  const now = new Date().toISOString();

  return (parsed.items ?? [])
    .filter(
      (item): item is AiItem & { headlineEnglish: string; summaryEnglish: string; sourceUrl: string } =>
        Boolean(item.headlineEnglish && item.summaryEnglish && item.sourceUrl && allowed.has(item.sourceUrl)),
    )
    .map((item, index) => ({
      id: `${category}-${index}-${item.sourceUrl}`,
      category,
      headline_english: item.headlineEnglish,
      headline_hindi: item.headlineHindi || item.headlineEnglish,
      headline_hinglish: item.headlineHinglish || item.headlineEnglish,
      summary_english: item.summaryEnglish,
      summary_hindi: item.summaryHindi || item.summaryEnglish,
      summary_hinglish: item.summaryHinglish || item.summaryEnglish,
      source_name: sourceName(item.sourceUrl),
      source_url: item.sourceUrl,
      published_at: now,
    }));
}

/**
 * Central queue: categories are processed strictly one at a time, with a delay
 * between Tavily requests. A failing category never aborts the brief.
 */
export async function buildDailyBrief(categories: BriefCategory[]): Promise<BriefCategoryResult[]> {
  const queue = categories.filter((category) => BRIEF_CATEGORIES.includes(category));
  const output: BriefCategoryResult[] = [];

  for (let index = 0; index < queue.length; index += 1) {
    const category = queue[index] as BriefCategory;
    if (index > 0) await wait(QUEUE_DELAY_MS);

    console.log(`[daily-brief] searching ${category} (${index + 1}/${queue.length})`);
    const search = await searchWithRetry(QUERIES[category]);

    if (!search.ok) {
      output.push({ category, status: "failed", message: FAILED, items: [] });
      continue;
    }
    if (search.results.length === 0) {
      output.push({ category, status: "empty", message: NO_NEWS, items: [] });
      continue;
    }

    const items = await summarise(category, search.results);
    if (items === null) {
      output.push({ category, status: "failed", message: FAILED, items: [] });
    } else if (items.length === 0) {
      output.push({ category, status: "empty", message: NO_NEWS, items: [] });
    } else {
      output.push({ category, status: "ok", items });
    }
  }

  return output;
}
