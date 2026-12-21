import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { newsMemoryCategory, newsMemoryContent } from "./brain-news";
import { ownerKeySchema } from "./brain-preservation";

const id = z.string().uuid();
const category = z.enum(["Goals", "Projects", "Preferences", "Interests", "Business Ideas", "Investments"]);
const sourceUrl = z.string().url().max(8000).refine((value) => /^https?:\/\//i.test(value));

export const listSavedNews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ urls: z.array(sourceUrl).max(1000) }).parse(d))
  .handler(async ({ data, context }) => {
    const store = await import("./brain-store.server");
    return { urls: await store.savedNewsUrls(context.supabase, context.userId, data.urls) };
  });

export const saveBriefToBrain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    sourceUrl, headline: z.string().min(1).max(10000), summary: z.string().max(20000),
    sourceName: z.string().max(1000), newsCategory: z.string().max(200),
  }).parse(d))
  .handler(async ({ data, context }) => {
    try {
      const store = await import("./brain-store.server");
      return { ok: await store.saveNewsMemory(context.supabase, context.userId,
        newsMemoryContent(data.headline, data.summary, data.sourceName, data.sourceUrl),
        newsMemoryCategory(data.newsCategory), data.sourceUrl) };
    } catch {
      return { ok: false };
    }
  });

export const listBrain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ trash: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const store = await import("./brain-store.server");
    try {
      if (!data.trash) await store.analyzeIdleSessions(context.supabase, context.userId).catch(() => undefined);
      return { memories: await store.listMemories(context.supabase, context.userId, data.trash) };
    } catch {
      throw new Error("Could not load Brain. Please try again.");
    }
  });

export const addMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ content: z.string().trim().min(1).max(2000), category }).parse(d))
  .handler(async ({ data, context }) => {
    const store = await import("./brain-store.server");
    return { ok: await store.createMemory(context.supabase, context.userId, { content: data.content, category: data.category, status: "confirmed", source: "manual" }) };
  });

export const updateBrainMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id, content: z.string().trim().min(1).max(2000).optional(), category: category.optional(), pinned: z.boolean().optional(), accept: z.boolean().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const store = await import("./brain-store.server");
    return {
      ok: await store.updateMemory(context.supabase, context.userId, data.id, {
        ...(data.content !== undefined ? { content: data.content } : {}),
        ...(data.category ? { category: data.category } : {}),
        ...(data.pinned !== undefined ? { pinned: data.pinned } : {}),
        ...(data.accept ? { status: "confirmed" as const } : {}),
      }),
    };
  });

export const deleteBrainMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(async ({ data, context }) => {
    const store = await import("./brain-store.server");
    return { ok: await store.deleteMemory(context.supabase, context.userId, data.id) };
  });

export const restoreBrainMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(async ({ data, context }) => {
    const store = await import("./brain-store.server");
    return { ok: await store.restoreMemory(context.supabase, context.userId, data.id) };
  });

export const deleteBrainMemoryForever = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(async ({ data, context }) => {
    const store = await import("./brain-store.server");
    return { ok: await store.permanentlyDeleteMemory(context.supabase, context.userId, data.id) };
  });

export const dismissBrainSuggestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(async ({ data, context }) => {
    const store = await import("./brain-store.server");
    return { ok: await store.permanentlyDeleteMemory(context.supabase, context.userId, data.id, true) };
  });

export const checkBrainBackupKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ key: ownerKeySchema }).parse(d))
  .handler(async ({ data, context }) => {
    const store = await import("./brain-store.server");
    return store.previewOwnerKey(context.supabase, data.key);
  });

export const claimBrainBackupKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ key: ownerKeySchema }).parse(d))
  .handler(async ({ data, context }) => {
    const store = await import("./brain-store.server");
    return store.claimOwnerKey(context.supabase, data.key);
  });

export const exportBrainBackup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({}).parse(d))
  .handler(async ({ context }) => {
    const store = await import("./brain-store.server");
    return { memories: await store.exportMemories(context.supabase, context.userId) };
  });

/** Called when the user leaves a research session (= session finished). */
export const finishResearchSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(async ({ data, context }) => {
    const store = await import("./brain-store.server");
    try {
      return { result: await store.analyzeSession(context.supabase, context.userId, data.id) };
    } catch {
      return { result: "skipped" as const };
    }
  });
