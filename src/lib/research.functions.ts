import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const SAFE_ERROR = "Service temporarily unavailable. Please try again.";
const owner = z.string().min(16).max(64).regex(/^[a-zA-Z0-9-]+$/);
const id = z.string().uuid();

export const listResearch = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ owner }).parse(d))
  .handler(async ({ data }) => {
    const store = await import("./research-store.server");
    try {
      return { sessions: await store.listSessions(data.owner) };
    } catch {
      return { sessions: [] };
    }
  });

export const getResearch = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ owner, id }).parse(d))
  .handler(async ({ data }) => {
    const store = await import("./research-store.server");
    return { session: await store.getSession(data.owner, data.id) };
  });

export const runResearch = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ owner, id: id.optional(), question: z.string().trim().min(2).max(2000), websiteMode: z.boolean().default(false) }).parse(d),
  )
  .handler(async ({ data }) => {
    const store = await import("./research-store.server");
    const { runResearchEngine, WebSearchFailedError } = await import("./research-engine.server");

    if (!(await store.consumeRateLimit(data.owner))) {
      return { ok: false as const, error: "You've reached the hourly research limit. Please try again later." };
    }
    const existing = data.id ? await store.getSession(data.owner, data.id) : null;
    if (data.id && !existing) return { ok: false as const, error: "This research no longer exists." };

    try {
      const history = existing?.messages ?? [];
      const { result, sources, title, webSources, failover } = await runResearchEngine({
        websiteMode: data.websiteMode,
        owner: data.owner,
        sessionId: existing?.id,
        question: data.question,
        history,
      });
      const now = new Date().toISOString();
      const session = await store.saveSession(data.owner, {
        id: existing?.id,
        title: existing?.title ?? title,
        messages: [
          ...history,
          { role: "user", content: data.question, timestamp: now, sources_used: [] },
          { role: "assistant", content: result.overview, timestamp: now, sources_used: sources, result, website_mode: data.websiteMode, web_sources: webSources, ...(data.websiteMode ? { failover } : {}) },
        ],
        key_findings: result.key_findings,
        sources_used: Array.from(new Set([...(existing?.sources_used ?? []), ...sources])),
      });
      return { ok: true as const, session, failover: data.websiteMode ? failover : null };
    } catch (error) {
      if (error instanceof WebSearchFailedError) {
        return {
          ok: false as const,
          error: "Web search is unavailable right now — both search keys failed. No web results were used. Please try again, or turn Website Mode off.",
          failover: error.failover,
        };
      }
      console.error("[research] run failed", error instanceof Error ? error.name + ":" + error.message.slice(0,200) : "unknown");
      return { ok: false as const, error: SAFE_ERROR };
    }
  });

export const renameResearch = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ owner, id, title: z.string().trim().min(1).max(120) }).parse(d))
  .handler(async ({ data }) => {
    const store = await import("./research-store.server");
    return { ok: await store.renameSession(data.owner, data.id, data.title) };
  });

export const pinResearch = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ owner, id, pinned: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const store = await import("./research-store.server");
    return { ok: await store.setPinned(data.owner, data.id, data.pinned) };
  });

export const deleteResearch = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ owner, id }).parse(d))
  .handler(async ({ data }) => {
    const store = await import("./research-store.server");
    return { ok: await store.deleteSession(data.owner, data.id) };
  });

export const saveToBrain = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ owner, id, note: z.string().trim().max(1000).optional() }).parse(d),
  )
  .handler(async ({ data }) => {
    const store = await import("./research-store.server");
    const session = await store.getSession(data.owner, data.id);
    if (!session) return { ok: false };
    const last = [...session.messages].reverse().find((m) => m.role === "assistant" && m.result);
    if (!last?.result) return { ok: false };
    const content = [`${session.title}`, last.result.overview, ...last.result.key_findings.map((f, i) => `${i + 1}. ${f}`)].join("\n");
    return { ok: await store.saveBrainNote(data.owner, { content, note: data.note, sessionId: session.id }) };
  });
