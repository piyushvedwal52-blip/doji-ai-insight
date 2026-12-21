import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const SAFE_ERROR = "Service temporarily unavailable. Please try again.";
const id = z.string().uuid();

export const listResearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({}).parse(d))
  .handler(async ({ context }) => {
    const store = await import("./research-store.server");
    try {
      return { sessions: await store.listSessions(context.supabase, context.userId) };
    } catch {
      return { sessions: [] };
    }
  });

export const getResearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(async ({ data, context }) => {
    const store = await import("./research-store.server");
    return { session: await store.getSession(context.supabase, context.userId, data.id) };
  });

export const runResearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id: id.optional(), question: z.string().trim().min(2).max(2000), websiteMode: z.boolean().default(false) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const store = await import("./research-store.server");
    const { runResearchEngine, WebSearchFailedError } = await import("./research-engine.server");
    const { supabase, userId } = context;

    if (!(await store.consumeRateLimit(supabase, userId))) {
      return { ok: false as const, error: "You've reached the hourly research limit. Please try again later." };
    }
    const existing = data.id ? await store.getSession(supabase, userId, data.id) : null;
    if (data.id && !existing) return { ok: false as const, error: "This research no longer exists." };

    try {
      const history = existing?.messages ?? [];
      const { result, sources, title, webSources, failover } = await runResearchEngine({
        websiteMode: data.websiteMode,
        supabase,
        userId,
        sessionId: existing?.id,
        question: data.question,
        history,
      });
      const now = new Date().toISOString();
      const session = await store.saveSession(supabase, userId, {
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
      console.error("[research] run failed", error instanceof Error ? error.name : "unknown");
      return { ok: false as const, error: SAFE_ERROR };
    }
  });

export const renameResearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id, title: z.string().trim().min(1).max(120) }).parse(d))
  .handler(async ({ data, context }) => {
    const store = await import("./research-store.server");
    return { ok: await store.renameSession(context.supabase, context.userId, data.id, data.title) };
  });

export const pinResearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id, pinned: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const store = await import("./research-store.server");
    return { ok: await store.setPinned(context.supabase, context.userId, data.id, data.pinned) };
  });

export const deleteResearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(async ({ data, context }) => {
    const store = await import("./research-store.server");
    return { ok: await store.deleteSession(context.supabase, context.userId, data.id) };
  });

export const saveToBrain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id, note: z.string().trim().max(1000).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const store = await import("./research-store.server");
    const session = await store.getSession(context.supabase, context.userId, data.id);
    if (!session) return { ok: false };
    const last = [...session.messages].reverse().find((m) => m.role === "assistant" && m.result);
    if (!last?.result) return { ok: false };
    const content = [`${session.title}`, last.result.overview, ...last.result.key_findings.map((f, i) => `${i + 1}. ${f}`)].join("\n");
    return { ok: await store.saveBrainNote(context.supabase, context.userId, { content, note: data.note, sessionId: session.id }) };
  });
