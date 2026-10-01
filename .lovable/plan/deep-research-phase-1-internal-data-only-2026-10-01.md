# Deep Research — Phase 1 (internal data only)

## 1. Files

Create
- `src/lib/research-store.server.ts` — create, read, list, rename, pin, delete sessions; append messages.
- `src/lib/research-context.server.ts` — the relevance classifier plus source fetchers (Daily Brief, IPO, past research, Brain stub).
- `src/lib/research-engine.server.ts` — runs classifier, then fetches context, then the main answer call; parses structured JSON (overview, key findings, analysis sections).
- `src/lib/research-rate-limit.server.ts` — per-visitor limiter backed by a small table.
- `src/lib/research.functions.ts` — server functions: `runResearch`, `continueResearch`, `listSessions`, `getSession`, `renameSession`, `togglePin`, `deleteSession`.
- `src/components/research-ui.tsx` — empty state, session detail cards, history column, delete dialog, loading skeleton.
- `drizzle/migrations/0003_create_research.sql`

Modify
- `src/routes/deep-research.tsx` — replace the placeholder with the real page. `?session=<id>` selects a session, so the back arrow and history items work without adding new routes.
- `src/lib/provider-router.server.ts` — add an optional `jsonMode` flag to `generateAiText`. The key order stays the same.

Unchanged: the sidebar, top bar, Home, Daily Brief, and Market Intelligence.

## 2. Database

`research_sessions`
- `id` uuid pk
- `owner_key` text — anonymous visitor id; see Risks
- `title` text
- `pinned` boolean default false
- `messages` jsonb — `[{ role: "user"|"assistant", content, timestamp, sources_used: string[], result?: { overview, key_findings[], analysis[{ topic, summary, detail }] } }]`
- `key_findings` jsonb — the latest findings, so history rows load quickly
- `sources_used` jsonb — combined list of sources used in the session
- `created_at`, `updated_at` timestamptz
- Indexes: `(owner_key, pinned, updated_at desc)`

`research_rate_limits`
- `owner_key` text
- `window_start` timestamptz
- `count` int
- Primary key: `(owner_key, window_start)`

Access rules: RLS on, with no anon or authenticated policies. Everything goes through server functions using the admin client, filtered by `owner_key`. Grants are for `service_role` only.

## 3. Relevance routing

- One call through `generateAiText` (Gemini 1, then Gemini 2, then Groq) in JSON mode.
- The input is only the latest question plus four one-line source descriptions:
  - daily_brief: today's and recent verified news by category
  - ipo: Indian Mainboard/SME IPOs with dates, price, financials
  - brain: the user's saved long-term notes
  - past_research: this user's earlier research titles and findings
- The output is `{"sources":[...]}`. Only known names are accepted. If parsing fails, it falls back to `[]`, and the answer still runs.
- Fetchers:
  - **daily_brief:** last 2 days from `daily_brief_cache`, capped at about 20 items, headline + summary + source only.
  - **ipo:** reuses `listIpos`, with compact fields and at most about 20 rows.
  - **past_research:** titles + key findings from this owner's last 5 sessions.
  - **brain:** returns empty until a Brain table exists, with no error and no mention in the answer.
- The main prompt gets the question, recent chat turns (trimmed), and only the fetched context. It must return strict JSON and must mark statements that are general knowledge and not from DOJI's data.

## 4. Effort estimate
- Step 1: migration + store + rate limit + router flag
- Step 2: classifier + engine + server functions, tested live
- Step 3: page UI (empty state, detail view, history column, actions)
- Step 4: browser check on desktop and mobile, then fixes

That is about 4 build messages, plus 1–2 for fixes. The credit cost depends on your plan: expect roughly the same cost as the IPO frontend work. AI calls use your own Gemini/Groq keys, so they are not billed as workspace AI credits.

## 5. Risks / missing pieces
- **No sign-in exists in DOJI.** A true "per-user" rate limit and private history need accounts. My assumption for Phase 1 is an anonymous visitor id stored in the browser and sent to the server. It is used for history and the limit (for example 20 research runs per hour). Anyone clearing their browser loses their history. Adding real sign-in is a separate step if you want it.
- **Brain has no storage yet**, so it is always skipped for now.
- **The main AI chat does not exist yet.** `getIpoChatContext` stays unused.
- **Gemini overloads** (seen earlier as 503 errors) can slow answers. Failover covers this. If all three providers fail, the safe error is shown and nothing is saved.
- **Two AI calls per question** (classifier + answer). This is the minimum for the routing design.
- **"Research History" button:** on desktop the column is always visible. On mobile the button opens it as a slide-over panel. This is an assumption.
- **Model choice:** the plan keeps your own Gemini/Groq key failover as you asked, not the built-in Lovable AI models.
