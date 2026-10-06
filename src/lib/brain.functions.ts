import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const owner = z.string().min(16).max(64).regex(/^[a-zA-Z0-9-]+$/);
const id = z.string().uuid();
const category = z.enum(["Goals", "Projects", "Preferences", "Interests", "Business Ideas", "Investments"]);

export const listBrain = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ owner }).parse(d))
  .handler(async ({ data }) => {
    const store = await import("./brain-store.server");
    try {
      await store.analyzeIdleSessions(data.owner).catch(() => undefined);
      return { memories: await store.listMemories(data.owner) };
    } catch {
      return { memories: [] };
    }
  });

export const addMemory = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ owner, content: z.string().trim().min(1).max(2000), category }).parse(d))
  .handler(async ({ data }) => {
    const store = await import("./brain-store.server");
    return { ok: await store.createMemory(data.owner, { content: data.content, category: data.category, status: "confirmed", source: "manual" }) };
  });

export const updateBrainMemory = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ owner, id, content: z.string().trim().min(1).max(2000).optional(), category: category.optional(), pinned: z.boolean().optional(), accept: z.boolean().optional() }).parse(d),
  )
  .handler(async ({ data }) => {
    const store = await import("./brain-store.server");
    return {
      ok: await store.updateMemory(data.owner, data.id, {
        ...(data.content !== undefined ? { content: data.content } : {}),
        ...(data.category ? { category: data.category } : {}),
        ...(data.pinned !== undefined ? { pinned: data.pinned } : {}),
        ...(data.accept ? { status: "confirmed" as const } : {}),
      }),
    };
  });

export const deleteBrainMemory = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ owner, id }).parse(d))
  .handler(async ({ data }) => {
    const store = await import("./brain-store.server");
    return { ok: await store.deleteMemory(data.owner, data.id) };
  });

/** Called when the user leaves a research session (= session finished). */
export const finishResearchSession = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ owner, id }).parse(d))
  .handler(async ({ data }) => {
    const store = await import("./brain-store.server");
    try {
      return { result: await store.analyzeSession(data.owner, data.id) };
    } catch {
      return { result: "skipped" as const };
    }
  });
