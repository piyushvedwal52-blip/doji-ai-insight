// Deep Research Phase 1: classify the question, fetch only the relevant
// internal sources, then produce a structured answer. No web calls.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { istToday, listIpos } from "./ipo-store.server";
import { generateAiText, searchWeb, type AttemptTrace } from "./provider-router.server";
import {
  recentFindings,
  type ResearchMessage,
  type ResearchResult,
  type ResearchFailover,
  type ResearchSource,
  type WebSource,
} from "./research-store.server";

type UserClient = SupabaseClient<Database>;

/** Hard cap on Tavily searches one research question may trigger. */
export const MAX_WEB_SEARCHES_PER_REQUEST = 1;
const MAX_WEB_RESULTS = 6;

export class WebSearchFailedError extends Error {
  constructor(public failover: ResearchFailover) {
    super("web-search-failed");
    this.name = "WebSearchFailedError";
  }
}

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const SOURCES: ResearchSource[] = ["daily_brief", "ipo", "brain", "past_research"];

function parseJson<T>(text: string): T | null {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as T;
    } catch {
      return null;
    }
  }
}

/** One small call: latest question + one-line source descriptions only. */
export async function classifySources(question: string): Promise<ResearchSource[]> {
  try {
    const { text } = await generateAiText({
      jsonMode: true,
      system:
        "You route questions to internal data sources. Reply with JSON only: {\"sources\":[...]}. Use any subset of the source names, or an empty list.",
      prompt: [
        "Sources:",
        "- daily_brief: recent verified news by category (global, India, AI, tech, startups, business, policy, economy)",
        "- ipo: Indian Mainboard/SME IPOs with dates, price band, issue size, financials",
        "- brain: the user's own saved memories (their goals, projects, preferences, interests, business ideas, investments) — pick only when the question concerns the user personally or refers to their plans",
        "- past_research: the user's earlier research titles and findings",
        "",
        `Question: ${question.slice(0, 600)}`,
      ].join("\n"),
    });
    const parsed = parseJson<{ sources?: unknown }>(text);
    const list = Array.isArray(parsed?.sources) ? parsed.sources : [];
    return SOURCES.filter((source) => list.includes(source));
  } catch {
    return [];
  }
}

async function dailyBriefContext(): Promise<string> {
  const since = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
  const { data } = await supabaseAdmin
    .from("daily_brief_cache")
    .select("brief_date, category, items")
    .gte("brief_date", since)
    .order("brief_date", { ascending: false });
  const lines: string[] = [];
  for (const row of data ?? []) {
    for (const item of (row.items as { headlineEnglish?: string; summaryEnglish?: string; sourceName?: string }[]) ?? []) {
      if (lines.length >= 20) break;
      lines.push(`- [${row.category}, ${row.brief_date}] ${item.headlineEnglish ?? ""} — ${item.summaryEnglish ?? ""} (${item.sourceName ?? "source"})`);
    }
  }
  return lines.join("\n");
}

const MAX_IPO_CONTEXT = 50;
const STATUS_ORDER: Record<string, number> = { Open: 0, Upcoming: 1, Closed: 2 };

async function ipoContext(): Promise<string> {
  // listIpos already derives each status from today's date.
  const ipos = [...(await listIpos())].sort(
    (a, b) => (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3),
  );
  const counts = ["Open", "Upcoming", "Closed"]
    .map((s) => `${s}: ${ipos.filter((ipo) => ipo.status === s).length}`)
    .join(", ");
  const lines = ipos
    .slice(0, MAX_IPO_CONTEXT)
    .map(
      (ipo) =>
        `- ${ipo.company_name} (${ipo.ipo_type}, ${ipo.exchange}, ${ipo.status}) sector: ${ipo.sector ?? "n/a"}; opens ${ipo.open_date ?? "n/a"}, closes ${ipo.close_date ?? "n/a"}, listing ${ipo.listing_date ?? "n/a"}; price ${ipo.price_band ?? "n/a"}; size ${ipo.issue_size ?? "n/a"}; revenue ${ipo.revenue ?? "n/a"}; net profit ${ipo.net_profit ?? "n/a"}`,
    );
  if (!lines.length) return "";
  return [`Today (IST): ${istToday()}. Complete IPO list — totals ${counts}. List every matching IPO when asked.`, ...lines].join("\n");
}

async function pastResearchContext(client: UserClient, userId: string, excludeId?: string): Promise<string> {
  const rows = await recentFindings(client, userId, excludeId);
  return rows.map((row) => `- ${row.title}: ${row.key_findings.join(" | ")}`).join("\n");
}

/** Confirmed Brain memories only; empty string means skip silently. */
async function brainContext(client: UserClient, userId: string): Promise<string> {
  const { confirmedContext } = await import("./brain-store.server");
  return confirmedContext(client, userId);
}

export async function runResearchEngine(input: {
  supabase: UserClient;
  userId: string;
  sessionId?: string | undefined;
  question: string;
  history: ResearchMessage[];
  websiteMode?: boolean;
}): Promise<{ result: ResearchResult; sources: ResearchSource[]; title: string; webSources: WebSource[]; failover: ResearchFailover }> {
  const failover: ResearchFailover = { tavily: [], ai: [] };
  let webBlock = "";
  let webSources: WebSource[] = [];
  if (input.websiteMode) {
    // Website Mode ON only: at most MAX_WEB_SEARCHES_PER_REQUEST Tavily calls.
    const trace: AttemptTrace[] = [];
    let searches = 0;
    try {
      searches += 1;
      if (searches > MAX_WEB_SEARCHES_PER_REQUEST) throw new Error("cap");
      const { results } = await searchWeb(input.question.slice(0, 380), {
        websiteMode: true,
        maxResults: MAX_WEB_RESULTS,
        trace,
      });
      failover.tavily = trace;
      webSources = results.slice(0, MAX_WEB_RESULTS).map((r) => ({
        title: r.title || domainOf(r.url),
        url: r.url,
        domain: domainOf(r.url),
        ...(r.imageUrl ? { image_url: r.imageUrl } : {}),
      }));
      webBlock = results
        .slice(0, MAX_WEB_RESULTS)
        .map((r, i) => `[W${i + 1}] ${r.title} (${domainOf(r.url)})\n${r.content.slice(0, 700)}`)
        .join("\n\n");
    } catch {
      failover.tavily = trace;
      throw new WebSearchFailedError(failover);
    }
  }

  const picked = await classifySources(input.question);
  console.info("[research] sources picked", picked.join(",") || "none");

  const blocks: string[] = [];
  const used: ResearchSource[] = [];
  for (const source of picked) {
    let text = "";
    try {
      if (source === "daily_brief") text = await dailyBriefContext();
      if (source === "ipo") text = await ipoContext();
      if (source === "past_research") text = await pastResearchContext(input.supabase, input.userId, input.sessionId);
      if (source === "brain") text = await brainContext(input.supabase, input.userId);
    } catch {
      text = "";
    }
    if (text) {
      blocks.push(`### ${source}\n${text}`);
      used.push(source);
    }
  }

  const history = input.history
    .slice(-6)
    .map((message) =>
      message.role === "user"
        ? `User: ${message.content}`
        : `Assistant overview: ${message.result?.overview ?? message.content}`,
    )
    .join("\n")
    .slice(0, 4000);

  const { text } = await generateAiText({
    jsonMode: true,
    system: [
      "You are DOJI Deep Research, an analyst. Answer using the DOJI internal data provided first.",
      "If web search results are provided, you may use them for external facts; never invent web facts beyond them.",
      "Never invent specific news, numbers, dates or IPO facts that are not in the data.",
      "When a statement is general background knowledge and not from DOJI data, prefix it with \"(General knowledge)\".",
      "Reply with JSON only, no markdown:",
      '{"title":"short 3-7 word title","overview":"3-4 sentence summary","key_findings":["4-6 concise findings"],"analysis":[{"topic":"sub-topic name","summary":"2-3 sentences","detail":"one fuller paragraph"}]}',
      "Give 4-6 analysis sub-topics fitted to the question (e.g. Market Overview, Major Players, Opportunities, Risks & Challenges, Future Outlook).",
    ].join("\n"),
    prompt: [
      history ? `Earlier conversation:\n${history}\n` : "",
      blocks.length ? `DOJI internal data:\n${blocks.join("\n\n")}\n` : "No DOJI internal data matched this question.\n",
      webBlock ? `Web search results (use only these for external facts):\n${webBlock}\n` : "",
      `Question: ${input.question}`,
    ].join("\n"),
    trace: failover.ai,
  });

  const parsed = parseJson<Partial<ResearchResult> & { title?: string }>(text);
  if (!parsed || typeof parsed.overview !== "string") throw new Error("Research could not be generated.");

  const result: ResearchResult = {
    overview: parsed.overview,
    key_findings: (Array.isArray(parsed.key_findings) ? parsed.key_findings : []).filter((f): f is string => typeof f === "string").slice(0, 8),
    analysis: (Array.isArray(parsed.analysis) ? parsed.analysis : [])
      .filter((a) => a && typeof a.topic === "string")
      .slice(0, 8)
      .map((a) => ({ topic: a.topic, summary: String(a.summary ?? ""), detail: String(a.detail ?? "") })),
  };
  const title = (typeof parsed.title === "string" && parsed.title.trim()) || input.question.slice(0, 60);
  return { result, sources: used, title, webSources, failover };
}
