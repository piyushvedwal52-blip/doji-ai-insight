// Server-only provider router. Secrets are read from server env at call time and
// never leave this module: callers get sanitized results or a generic error.
// Never log or return key material.

const SAFE_ERROR = "Service temporarily unavailable. Please try again.";
const REQUEST_TIMEOUT_MS = 30_000;

export class ProviderUnavailableError extends Error {
  constructor() {
    super(SAFE_ERROR);
    this.name = "ProviderUnavailableError";
  }
}

type Attempt = { provider: "gemini" | "groq" | "tavily"; keyName: string; key: string };

function secret(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() ? value : undefined;
}

/** Whether a failure justifies moving on to the next provider/key. */
function isSwitchable(status: number | undefined): boolean {
  if (status === undefined) return true; // network error or timeout
  return status === 408 || status === 409 || status === 429 || status >= 500;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Log without credentials: key names only, never values. */
function logFailure(attempt: Attempt, status: number | undefined) {
  console.error(
    `[provider-router] ${attempt.provider} attempt via ${attempt.keyName} failed` +
      (status !== undefined ? ` (status ${status})` : " (network/timeout)"),
  );
}

/**
 * Runs each candidate at most once, in order, switching on rate limit, quota,
 * timeout, server error or unavailability. No retry loops.
 */
export type AttemptTrace = { label: string; status: "Success" | "Failed" };

const LABELS: Record<string, string> = {
  GEMINI_API_KEY_1: "Gemini 1",
  GEMINI_API_KEY_2: "Gemini 2",
  GROQ_API_KEY_1: "Groq 1",
  GROQ_API_KEY_2: "Groq 2",
  TAVILY_API_KEY_1: "Tavily Key 1",
  TAVILY_API_KEY_2: "Tavily Key 2",
};

async function runChain<T>(
  attempts: Attempt[],
  run: (attempt: Attempt) => Promise<{ ok: true; value: T } | { ok: false; status?: number }>,
  trace?: AttemptTrace[],
): Promise<T> {
  for (const attempt of attempts) {
    let result: { ok: true; value: T } | { ok: false; status?: number };
    try {
      result = await run(attempt);
    } catch {
      result = { ok: false };
    }
    trace?.push({ label: LABELS[attempt.keyName] ?? attempt.provider, status: result.ok ? "Success" : "Failed" });
    if (result.ok) return result.value;
    logFailure(attempt, result.status);
    if (!isSwitchable(result.status)) continue; // still only one try per provider
  }
  throw new ProviderUnavailableError();
}

// ---------------------------------------------------------------- AI text

export type AiTextRequest = {
  prompt: string;
  system?: string;
  /** Ask the provider for a JSON-only response. */
  jsonMode?: boolean;
  /** Optional collector of which providers were tried (labels only, no keys). */
  trace?: AttemptTrace[];
  /** Optional provider key order. Default: Gemini 1 -> Gemini 2 -> Groq 1 -> Groq 2. */
  order?: AiKeyName[];
  /** Optional per-provider timeout in ms. Default 30s. */
  timeoutMs?: number;
};

export type AiKeyName = "GEMINI_API_KEY_1" | "GEMINI_API_KEY_2" | "GROQ_API_KEY_1" | "GROQ_API_KEY_2";
const DEFAULT_AI_ORDER: AiKeyName[] = ["GEMINI_API_KEY_1", "GEMINI_API_KEY_2", "GROQ_API_KEY_1", "GROQ_API_KEY_2"];

/** Gemini key 1 -> Gemini key 2 -> Groq key 1 -> Groq key 2 (fallback only). Returns text only. */
export async function generateAiText(request: AiTextRequest): Promise<{ text: string }> {
  const attempts: Attempt[] = [];
  for (const keyName of request.order ?? DEFAULT_AI_ORDER) {
    const key = secret(keyName);
    if (key) attempts.push({ provider: keyName.startsWith("GEMINI") ? "gemini" : "groq", keyName, key });
  }
  if (attempts.length === 0) throw new ProviderUnavailableError();

  return runChain<{ text: string }>(attempts, async (attempt) => {
    if (attempt.provider === "gemini") {
      const response = await fetchWithTimeout(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent",
        {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": attempt.key },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: request.prompt }] }],
            ...(request.system
              ? { systemInstruction: { parts: [{ text: request.system }] } }
              : {}),
            ...(request.jsonMode
              ? { generationConfig: { responseMimeType: "application/json" } }
              : {}),
          }),
        },
        request.timeoutMs,
      );
      if (!response.ok) return { ok: false, status: response.status };
      const payload = (await response.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = (payload.candidates?.[0]?.content?.parts ?? [])
        .map((part) => part.text ?? "")
        .join("")
        .trim();
      if (!text) return { ok: false, status: 502 };
      return { ok: true, value: { text } };
    }

    const response = await fetchWithTimeout("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${attempt.key}` },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        messages: [
          ...(request.system ? [{ role: "system", content: request.system }] : []),
          { role: "user", content: request.prompt },
        ],
        ...(request.jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
    }, request.timeoutMs);
    if (!response.ok) return { ok: false, status: response.status };
    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = (payload.choices?.[0]?.message?.content ?? "").trim();
    if (!text) return { ok: false, status: 502 };
    return { ok: true, value: { text } };
  }, request.trace);
}

// ------------------------------------------------------------- Tavily web

export type TavilyResult = { title: string; url: string; content: string; publishedDate?: string; imageUrl?: string | undefined };
export type TavilyUsage = { credits?: number };

function safeImageUrl(value: unknown): string | undefined {
  const candidate =
    typeof value === "string"
      ? value
      : value && typeof value === "object" && "url" in value && typeof value.url === "string"
        ? value.url
        : undefined;
  if (!candidate) return undefined;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Web search via Tavily key 1 -> key 2. Call ONLY when Deep Research Website
 * Mode is ON; when it is OFF no Tavily request must be made.
 */
export async function searchWeb(
  query: string,
  options: {
    websiteMode: boolean;
    topic?: "general" | "news";
    days?: number;
    maxResults?: number;
    includeDomains?: string[];
    trace?: AttemptTrace[];
  },
): Promise<{ results: TavilyResult[]; usage?: TavilyUsage }> {
  if (!options.websiteMode) return { results: [] };

  const attempts: Attempt[] = [];
  const key1 = secret("TAVILY_API_KEY_1");
  const key2 = secret("TAVILY_API_KEY_2");
  if (key1) attempts.push({ provider: "tavily", keyName: "TAVILY_API_KEY_1", key: key1 });
  if (key2) attempts.push({ provider: "tavily", keyName: "TAVILY_API_KEY_2", key: key2 });
  if (attempts.length === 0) throw new ProviderUnavailableError();

  return runChain<{ results: TavilyResult[]; usage?: TavilyUsage }>(attempts, async (attempt) => {
    const response = await fetchWithTimeout("https://api.tavily.com/search", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${attempt.key}` },
      body: JSON.stringify({
        query,
        search_depth: "basic",
        include_images: true,
        include_usage: true,
        max_results: options.maxResults ?? 8,
        ...(options.includeDomains?.length ? { include_domains: options.includeDomains } : {}),
        ...(options.topic ? { topic: options.topic } : {}),
        ...(options.days !== undefined ? { days: options.days } : {}),
      }),
    });
    if (!response.ok) return { ok: false, status: response.status };
    const payload = (await response.json()) as {
      results?: { title?: string; url?: string; content?: string; published_date?: string; images?: unknown[] }[];
      usage?: { credits?: number };
    };
    const results: TavilyResult[] = (payload.results ?? [])
      .filter((item) => item.url)
      .map((item) => ({
        title: item.title ?? "",
        url: item.url as string,
        content: item.content ?? "",
        ...(item.published_date ? { publishedDate: item.published_date } : {}),
        ...(safeImageUrl(item.images?.[0]) ? { imageUrl: safeImageUrl(item.images?.[0]) } : {}),
      }));
    const credits = typeof payload.usage?.credits === "number" ? payload.usage.credits : undefined;
    console.info(
      `[provider-router] Tavily usage via ${attempt.keyName}: basic baseline=1 credit; reported=${credits ?? "unavailable"}`,
    );
    return { ok: true, value: { results, ...(credits !== undefined ? { usage: { credits } } : {}) } };
  }, options.trace);
}

/** Configuration status only — never values. */
export function getProviderKeyStatus(): Record<string, boolean> {
  return {
    TAVILY_API_KEY_1: Boolean(secret("TAVILY_API_KEY_1")),
    TAVILY_API_KEY_2: Boolean(secret("TAVILY_API_KEY_2")),
    GEMINI_API_KEY_1: Boolean(secret("GEMINI_API_KEY_1")),
    GEMINI_API_KEY_2: Boolean(secret("GEMINI_API_KEY_2")),
    GROQ_API_KEY_1: Boolean(secret("GROQ_API_KEY_1")),
    GROQ_API_KEY_2: Boolean(secret("GROQ_API_KEY_2")),
  };
}
