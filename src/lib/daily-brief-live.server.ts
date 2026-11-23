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
  "Trading & Investing",
  "Defence & Weapons",
  "Environment & Climate",
  "India Laws & Government",
  "World Affairs & Geopolitics",
  "Science & Discoveries",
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
  image_url?: string | undefined;
  /** True while Hindi/Hinglish text is missing or merely copied English. */
  needs_translation?: boolean | undefined;
};

/** Copied English is never a real translation. */
export function needsTranslation(item: BriefItem): boolean {
  if (item.needs_translation === true) return true;
  const same = (a?: string, b?: string) => !a || !a.trim() || a.trim() === (b ?? "").trim();
  return (
    same(item.headline_hindi, item.headline_english) ||
    same(item.headline_hinglish, item.headline_english) ||
    same(item.summary_hindi, item.summary_english) ||
    same(item.summary_hinglish, item.summary_english)
  );
}

export type BriefCategoryResult = {
  category: BriefCategory;
  status: "ok" | "empty" | "failed";
  message?: string;
  items: BriefItem[];
};

const QUEUE_DELAY_MS = 1_100; // free tier ~1 req/sec
const BACKOFF_MS = [2_000, 4_000, 8_000]; // max 3 retries
const AI_BACKOFF_MS = [2_000, 4_000]; // summarisation retries
const RECENT_DAYS = 2; // last 24-48 hours
const MAX_SEARCH_RESULTS = 6;
const MAX_ITEMS_PER_CATEGORY = 4;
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
  "Trading & Investing": "India stock market Sensex Nifty trading investing crypto bonds news today",
  "Defence & Weapons": "defence military weapons news today",
  "Environment & Climate": "environment climate change news today",
  "India Laws & Government": "India new laws Supreme Court parliament bills news today",
  "World Affairs & Geopolitics": "geopolitics international relations diplomacy news today",
  "Science & Discoveries": "science discoveries research breakthroughs news today",
};

export const TRADING_INVESTING_DOMAINS = [
  "economictimes.indiatimes.com",
  "moneycontrol.com",
  "livemint.com",
  "business-standard.com",
  "financialexpress.com",
  "ndtvprofit.com",
  "cnbctv18.com",
] as const;

export function getBriefSearchConfig(category: BriefCategory): {
  query: string;
  includeDomains?: string[];
} {
  return category === "Trading & Investing"
    ? { query: QUERIES[category], includeDomains: [...TRADING_INVESTING_DOMAINS] }
    : { query: QUERIES[category] };
}

export function getCategorySummaryRule(category: BriefCategory): string | undefined {
  if (category !== "Trading & Investing") return undefined;
  return "Keep only India-relevant market news about the stock market, trading, investing, mutual funds, crypto, bonds, or RBI/rate decisions that move markets. Drop unrelated stories.";
}

export function isTradingInvestingResultRelevant(result: Pick<TavilyResult, "title" | "content">): boolean {
  const text = `${result.title} ${result.content}`;
  const indiaContext = /\b(india|indian|sensex|nifty|nse|bse|rupee|inr|rbi|mumbai|dalal street)\b/i.test(text);
  const marketContext = /\b(stock|share|equity|market|trading|invest(?:ment|ing|or|ors)?|mutual funds?|crypto(?:currency)?|bitcoin|ethereum|bonds?|yields?|interest rates?|repo|rate cuts?|rate hikes?)\b/i.test(text);
  return indiaContext && marketContext;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function sourceName(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Source";
  }
}

function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname.replace(/^www\./, "")}${parsed.pathname.replace(/\/$/, "")}`;
  } catch {
    return url;
  }
}

function normalizeTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function publishedAt(result: TavilyResult | undefined, fallback: string): string {
  if (result?.publishedDate) {
    const parsed = new Date(result.publishedDate);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return fallback;
}

/** One Tavily search with exponential backoff. Empty results are NOT a failure. */
async function searchWithRetry(
  query: string,
  includeDomains?: string[],
): Promise<{ ok: true; results: TavilyResult[] } | { ok: false }> {
  for (let attempt = 0; attempt <= BACKOFF_MS.length; attempt += 1) {
    try {
      const { results } = await searchWeb(query, {
        websiteMode: true,
        topic: "news",
        days: RECENT_DAYS,
        maxResults: MAX_SEARCH_RESULTS,
        ...(includeDomains ? { includeDomains } : {}),
      });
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
    .map((result, index) => `[${index + 1}] title: ${result.title}\nurl: ${result.url}\ncontent: ${result.content}`)
    .join("\n\n");

  const system =
    "You summarise news strictly from the supplied search results. Never invent, guess, recall, or add any fact, story, headline, or source that is not present in the supplied results. Output valid JSON only, no markdown.";
  const prompt = `Category: ${category}

From the search results below, produce up to ${MAX_ITEMS_PER_CATEGORY} distinct news items. Use ONLY these results. Keep each summary to 2-3 sentences. Translate faithfully without adding facts.
${getCategorySummaryRule(category) ? `\n\nCategory-specific filter: ${getCategorySummaryRule(category)}` : ""}

Return JSON: {"items":[{"headlineEnglish":"","headlineHindi":"","headlineHinglish":"","summaryEnglish":"","summaryHindi":"","summaryHinglish":"","sourceUrl":"<exact url from the result you used>"}]}

Search results:
${numbered}`;

  // Retry summarisation (2s, 4s). generateAiText itself fails over Gemini 1 -> Gemini 2 -> Groq.
  for (let attempt = 0; attempt <= AI_BACKOFF_MS.length; attempt += 1) {
    let text: string | null = null;
    try {
      text = (await generateAiText({ system, prompt })).text;
    } catch {
      text = null;
    }

    if (text !== null) {
      const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
      try {
        const parsed = JSON.parse(cleaned) as { items?: AiItem[] };
        const byUrl = new Map(results.map((result) => [result.url, result]));
        const now = new Date().toISOString();
        const items = (parsed.items ?? [])
          .filter(
            (item): item is AiItem & { headlineEnglish: string; summaryEnglish: string; sourceUrl: string } =>
              Boolean(
                item.headlineEnglish && item.summaryEnglish && item.sourceUrl && byUrl.has(item.sourceUrl),
              ),
          )
          .map((item) => ({
            id: `${category}-${item.sourceUrl}`,
            category,
            headline_english: item.headlineEnglish,
            headline_hindi: item.headlineHindi || item.headlineEnglish,
            headline_hinglish: item.headlineHinglish || item.headlineEnglish,
            summary_english: item.summaryEnglish,
            summary_hindi: item.summaryHindi || item.summaryEnglish,
            summary_hinglish: item.summaryHinglish || item.summaryEnglish,
            source_name: sourceName(item.sourceUrl),
            source_url: item.sourceUrl,
            published_at: publishedAt(byUrl.get(item.sourceUrl), now),
            ...(byUrl.get(item.sourceUrl)?.imageUrl ? { image_url: byUrl.get(item.sourceUrl)?.imageUrl } : {}),
          }))
          .map((item) => ({ ...item, needs_translation: needsTranslation(item) }));
        return items;
      } catch {
        // fall through to retry
      }
    }

    const delay = AI_BACKOFF_MS[attempt];
    if (delay === undefined) return null;
    await wait(delay);
  }
  return null;
}

/** Raw Tavily fallback: never discard retrieved news because the AI failed. */
function rawItems(category: BriefCategory, results: TavilyResult[]): BriefItem[] {
  const now = new Date().toISOString();
  return results.slice(0, MAX_ITEMS_PER_CATEGORY).map((result) => ({
    id: `${category}-raw-${result.url}`,
    category,
    headline_english: result.title || sourceName(result.url),
    headline_hindi: result.title || sourceName(result.url),
    headline_hinglish: result.title || sourceName(result.url),
    summary_english: result.content,
    summary_hindi: result.content,
    summary_hinglish: result.content,
    source_name: sourceName(result.url),
    source_url: result.url,
    published_at: publishedAt(result, now),
    ...(result.imageUrl ? { image_url: result.imageUrl } : {}),
    needs_translation: true,
  }));
}

type Translation = { index?: number; headlineHindi?: string; headlineHinglish?: string; summaryHindi?: string; summaryHinglish?: string };

/**
 * One batched AI call translating ONLY existing English text of flagged items.
 * Groq-first failover, 6s per provider, no backoff sleeps. Never throws;
 * items that cannot be translated are returned unchanged (still flagged).
 */
export async function translateFlaggedItems(items: BriefItem[]): Promise<{ items: BriefItem[]; changed: boolean }> {
  const flagged = items.map((item, index) => ({ item, index })).filter(({ item }) => needsTranslation(item));
  if (flagged.length === 0) return { items, changed: false };

  const system =
    "You are a faithful translator. Translate ONLY the supplied English text. Never add, remove, invent, or change any fact, name, or number. Output valid JSON only, no markdown.";
  const prompt = `Translate each item's English headline and summary into Hindi (Devanagari script) and Hinglish (Hindi written in Latin script).

Return JSON: {"items":[{"index":0,"headlineHindi":"","headlineHinglish":"","summaryHindi":"","summaryHinglish":""}]}

Items:
${flagged.map(({ item, index }) => JSON.stringify({ index, headline: item.headline_english, summary: item.summary_english })).join("\n")}`;

    try {
      const { text } = await generateAiText({
        system,
        prompt,
        jsonMode: true,
        // Translation only: fastest provider first, ~6s each, no backoff sleeps.
        order: ["GROQ_API_KEY_1", "GEMINI_API_KEY_1", "GEMINI_API_KEY_2", "GROQ_API_KEY_2"],
        timeoutMs: 6_000,
      });
      const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
      const parsed = JSON.parse(cleaned) as { items?: Translation[] };
      const next = [...items];
      let changed = false;
      for (const t of parsed.items ?? []) {
        const original = typeof t.index === "number" ? next[t.index] : undefined;
        if (!original || !needsTranslation(original)) continue;
        if (!t.headlineHindi || !t.headlineHinglish || !t.summaryHindi || !t.summaryHinglish) continue;
        const candidate: BriefItem = {
          ...original,
          headline_hindi: t.headlineHindi,
          headline_hinglish: t.headlineHinglish,
          summary_hindi: t.summaryHindi,
          summary_hinglish: t.summaryHinglish,
          needs_translation: false,
        };
        // Hindi must actually be Devanagari, not copied English.
        if (!/[\u0900-\u097F]/.test(candidate.headline_hindi) || needsTranslation(candidate)) continue;
        next[t.index as number] = candidate;
        changed = true;
      }
      if (changed) return { items: next, changed };
    } catch {
      // All providers failed: give up silently, items stay flagged.
    }
  return { items, changed: false };
}

/**
 * Central queue: categories are processed strictly one at a time, with a delay
 * between Tavily requests. A failing category never aborts the brief.
 */
export async function buildDailyBrief(categories: BriefCategory[]): Promise<BriefCategoryResult[]> {
  const queue = categories.filter((category) => BRIEF_CATEGORIES.includes(category));
  const output: BriefCategoryResult[] = [];
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();

  for (let index = 0; index < queue.length; index += 1) {
    const category = queue[index] as BriefCategory;
    if (index > 0) await wait(QUEUE_DELAY_MS);

    console.log(`[daily-brief] searching ${category} (${index + 1}/${queue.length})`);
    const searchConfig = getBriefSearchConfig(category);
    const search = await searchWithRetry(searchConfig.query, searchConfig.includeDomains);

    if (!search.ok) {
      output.push({ category, status: "failed", message: FAILED, items: [] });
      continue;
    }

    // Drop stories already used by an earlier category.
    const categoryResults = category === "Trading & Investing"
      ? search.results.filter(isTradingInvestingResultRelevant)
      : search.results;
    const fresh = categoryResults.filter((result) => {
      const urlKey = normalizeUrl(result.url);
      const titleKey = normalizeTitle(result.title);
      if (seenUrls.has(urlKey) || (titleKey && seenTitles.has(titleKey))) return false;
      seenUrls.add(urlKey);
      if (titleKey) seenTitles.add(titleKey);
      return true;
    });

    if (fresh.length === 0) {
      output.push({ category, status: "empty", message: NO_NEWS, items: [] });
      continue;
    }

    const summarised = await summarise(category, fresh);
    const items = summarised && summarised.length > 0 ? summarised : rawItems(category, fresh);

    if (items.length === 0) {
      output.push({ category, status: "empty", message: NO_NEWS, items: [] });
    } else {
      output.push({ category, status: "ok", items: items.slice(0, MAX_ITEMS_PER_CATEGORY) });
    }
  }

  return output;
}
