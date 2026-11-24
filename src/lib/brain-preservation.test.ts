import { mock, test, beforeEach, expect } from "bun:test";
import { BRAIN_LIST_LIMIT, ownerKeySchema } from "./brain-preservation";

type Step = { method: string; args: unknown[] };
type Reply = { data: Record<string, unknown>[] | null; error: { code: string } | null; count?: number };
const calls: Step[][] = [];
let replies: Reply[] = [];
mock.module("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: (table: string) => {
    const steps: Step[] = [{ method: "from", args: [table] }];
    calls.push(steps);
    const query = new Proxy({}, { get: (_target, method) => {
      if (method === "then") return (resolve: (reply: Reply) => void) => resolve(replies.shift() ?? { data: [{ id: "memory", content: "Saved goal", category: "Goals" }], error: null });
      return (...args: unknown[]) => { steps.push({ method: String(method), args }); return query; };
    } });
    return query;
  },
} }));
mock.module("./provider-router.server", () => ({ generateAiText: () => { throw new Error("Unexpected AI call"); } }));
const store = await import("./brain-store.server");
const owner = "test-owner-capability-123456";
function has(method: string, ...args: unknown[]) { return calls.flat().some((s) => s.method === method && JSON.stringify(s.args) === JSON.stringify(args)); }
beforeEach(() => { calls.length = 0; replies = []; });

test("active lists hide Trash and allow 2000 memories through pagination", async () => {
  expect(BRAIN_LIST_LIMIT).toBe(2000);
  replies = Array.from({ length: 4 }, () => ({ data: Array.from({ length: 500 }, () => ({ id: "row" })), error: null }));
  expect((await store.listMemories(owner)).length).toBe(2000);
  expect(has("is", "deleted_at", null)).toBe(true);
  expect(has("range", 1500, 1999)).toBe(true);
});
test("Trash lists require a deletion timestamp", async () => {
  await store.listMemories(owner, true);
  expect(has("not", "deleted_at", "is", null)).toBe(true);
});
test("Delete moves an owner-scoped live row to Trash without removing it", async () => {
  expect(await store.deleteMemory(owner, "memory")).toBe(true);
  expect(has("delete")).toBe(false);
  expect(has("eq", "owner_key", owner)).toBe(true);
  const update = calls.flat().find((step) => step.method === "update");
  expect(typeof (update?.args[0] as Record<string, unknown>)?.["deleted_at"]).toBe("string");
});
test("Restore clears deleted_at only for an owner-scoped trashed row", async () => {
  await store.restoreMemory(owner, "memory");
  expect(has("not", "deleted_at", "is", null)).toBe(true);
  const patch = calls.flat().find((step) => step.method === "update")?.args[0] as Record<string, unknown>;
  expect(patch["deleted_at"]).toBe(null);
});
test("Delete forever cannot target live confirmed rows", async () => {
  await store.permanentlyDeleteMemory(owner, "memory");
  expect(has("delete")).toBe(true);
  expect(has("not", "deleted_at", "is", null)).toBe(true);
  expect(has("eq", "owner_key", owner)).toBe(true);
});
test("Dismiss permanently removes only an active suggestion", async () => {
  await store.permanentlyDeleteMemory(owner, "memory", true);
  expect(has("delete")).toBe(true);
  expect(has("eq", "status", "suggested")).toBe(true);
});
test("AI context includes only active confirmed memories", async () => {
  await store.confirmedContext(owner);
  expect(has("eq", "status", "confirmed")).toBe(true);
  expect(has("is", "deleted_at", null)).toBe(true);
});
test("saved Daily Brief URLs ignore Trash", async () => {
  await store.savedNewsUrls(owner, ["https://example.com/story"]);
  expect(has("is", "deleted_at", null)).toBe(true);
});
test("a repeated Daily Brief save restores Trash without overwriting original memory", async () => {
  replies = [{ data: null, error: { code: "23505" } }, { data: [], error: null }];
  expect(await store.saveNewsMemory(owner, "new text", "Interests", "https://example.com/story")).toBe(true);
  expect(has("eq", "source_url", "https://example.com/story")).toBe(true);
  const patch = calls.flat().find((step) => step.method === "update")?.args[0] as Record<string, unknown>;
  expect(patch["deleted_at"]).toBe(null);
  expect(Object.keys(patch).sort()).toEqual(["deleted_at", "updated_at"]);
});
test("backup exports beyond 2000 rows and includes Trash", async () => {
  replies = [...Array.from({ length: 4 }, () => ({ data: Array.from({ length: 500 }, () => ({ id: "row", deleted_at: "2026-01-01" })), error: null })), { data: [{ id: "last" }], error: null }];
  expect((await store.exportMemories(owner)).length).toBe(2001);
  expect(has("is", "deleted_at", null)).toBe(false);
});
test("key preview returns counts only, including trashed memories", async () => {
  replies = [{ data: null, error: null, count: 2 }, { data: null, error: null, count: 3 }];
  expect(await store.previewOwnerKey(owner)).toEqual({ memories: 2, researchSessions: 3 });
  expect(has("select", "id", { count: "exact", head: true })).toBe(true);
});
test("unknown owner keys are rejected", async () => {
  replies = [{ data: null, error: null, count: 0 }, { data: null, error: null, count: 0 }];
  await expect(store.previewOwnerKey(owner)).rejects.toThrow("Unknown key");
});
test("backup keys use the existing 16–64 character capability format", () => {
  expect(ownerKeySchema.safeParse("a".repeat(16)).success).toBe(true);
  expect(ownerKeySchema.safeParse("a".repeat(64)).success).toBe(true);
  expect(ownerKeySchema.safeParse("a".repeat(15)).success).toBe(false);
  expect(ownerKeySchema.safeParse("a".repeat(65)).success).toBe(false);
  expect(ownerKeySchema.safeParse("invalid/key-123456").success).toBe(false);
});