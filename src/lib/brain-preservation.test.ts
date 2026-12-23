import { mock, test, beforeEach, expect } from "bun:test";
import { BRAIN_LIST_LIMIT, ownerKeySchema } from "./brain-preservation";

type Step = { method: string; args: unknown[] };
type Reply = { data: Record<string, unknown>[] | null; error: { code: string } | null; count?: number };
const calls: Step[][] = [];
let replies: Reply[] = [];
const client = {
  from: (table: string) => {
    const steps: Step[] = [{ method: "from", args: [table] }];
    calls.push(steps);
    const query = new Proxy({}, { get: (_target, method) => {
      if (method === "then") return (resolve: (reply: Reply) => void) => resolve(replies.shift() ?? { data: [{ id: "memory", content: "Saved goal", category: "Goals" }], error: null });
      return (...args: unknown[]) => { steps.push({ method: String(method), args }); return query; };
    } });
    return query;
  },
};
mock.module("./provider-router.server", () => ({ generateAiText: () => { throw new Error("Unexpected AI call"); } }));
const store = await import("./brain-store.server");
const owner = "test-owner-capability-123456";
const userId = "11111111-1111-4111-8111-111111111111";
let rpcReply: { data: unknown; error: { message: string } | null } = { data: null, error: null };
client.rpc = async (name: string, args: unknown) => { calls.push([{ method: "rpc", args: [name, args] }]); return rpcReply; };
function has(method: string, ...args: unknown[]) { return calls.flat().some((s) => s.method === method && JSON.stringify(s.args) === JSON.stringify(args)); }
beforeEach(() => { calls.length = 0; replies = []; });

test("active lists hide Trash and allow 2000 memories through pagination", async () => {
  expect(BRAIN_LIST_LIMIT).toBe(2000);
  replies = Array.from({ length: 4 }, () => ({ data: Array.from({ length: 500 }, () => ({ id: "row" })), error: null }));
  expect((await store.listMemories(client, userId)).length).toBe(2000);
  expect(has("is", "deleted_at", null)).toBe(true);
  expect(has("range", 1500, 1999)).toBe(true);
});
test("Trash lists require a deletion timestamp", async () => {
  await store.listMemories(client, userId, true);
  expect(has("not", "deleted_at", "is", null)).toBe(true);
});
test("Delete moves an account-scoped live row to Trash without removing it", async () => {
  expect(await store.deleteMemory(client, userId, "memory")).toBe(true);
  expect(has("delete")).toBe(false);
  expect(has("eq", "user_id", userId)).toBe(true);
  const update = calls.flat().find((step) => step.method === "update");
  expect(typeof (update?.args[0] as Record<string, unknown>)?.["deleted_at"]).toBe("string");
});
test("Restore clears deleted_at only for an account-scoped trashed row", async () => {
  await store.restoreMemory(client, userId, "memory");
  expect(has("not", "deleted_at", "is", null)).toBe(true);
  const patch = calls.flat().find((step) => step.method === "update")?.args[0] as Record<string, unknown>;
  expect(patch["deleted_at"]).toBe(null);
});
test("Delete forever cannot target live confirmed rows", async () => {
  await store.permanentlyDeleteMemory(client, userId, "memory");
  expect(has("delete")).toBe(true);
  expect(has("not", "deleted_at", "is", null)).toBe(true);
  expect(has("eq", "user_id", userId)).toBe(true);
});
test("Dismiss permanently removes only an active suggestion", async () => {
  await store.permanentlyDeleteMemory(client, userId, "memory", true);
  expect(has("delete")).toBe(true);
  expect(has("eq", "status", "suggested")).toBe(true);
});
test("AI context includes only active confirmed memories", async () => {
  await store.confirmedContext(client, userId);
  expect(has("eq", "status", "confirmed")).toBe(true);
  expect(has("is", "deleted_at", null)).toBe(true);
});
test("saved Daily Brief URLs ignore Trash", async () => {
  await store.savedNewsUrls(client, userId, ["https://example.com/story"]);
  expect(has("is", "deleted_at", null)).toBe(true);
});
test("a repeated Daily Brief save restores Trash without overwriting original memory", async () => {
  replies = [{ data: [{ id: "restored" }], error: null }];
  expect(await store.saveNewsMemory(client, userId, "new text", "Interests", "https://example.com/story")).toBe(true);
  expect(has("eq", "source_url", "https://example.com/story")).toBe(true);
  const patch = calls.flat().find((step) => step.method === "update")?.args[0] as Record<string, unknown>;
  expect(patch["deleted_at"]).toBe(null);
  expect(Object.keys(patch).sort()).toEqual(["deleted_at", "updated_at"]);
});
test("backup exports beyond 2000 rows and includes Trash", async () => {
  replies = [...Array.from({ length: 4 }, () => ({ data: Array.from({ length: 500 }, () => ({ id: "row", deleted_at: "2026-01-01" })), error: null })), { data: [{ id: "last" }], error: null }];
  expect((await store.exportMemories(client, userId)).length).toBe(2001);
  expect(has("is", "deleted_at", null)).toBe(false);
});
test("key preview returns counts only using the authenticated RPC", async () => {
  rpcReply = { data: { memories: 2, researchSessions: 3, totalMemories: 2, totalResearchSessions: 3 }, error: null };
  expect(await store.previewOwnerKey(client, owner)).toEqual(rpcReply.data);
  expect(has("rpc", "preview_owner_key_import", { p_owner_key: owner })).toBe(true);
  expect(has("select")).toBe(false);
});
test("unknown owner keys are rejected", async () => {
  rpcReply = { data: null, error: { message: "Unknown backup key" } };
  await expect(store.previewOwnerKey(client, owner)).rejects.toThrow("Unknown key");
});
test("claim imports through the authenticated RPC without accepting a client user ID", async () => {
  rpcReply = { data: { memories: 2, researchSessions: 3 }, error: null };
  const result = await store.claimOwnerKey(client, owner);
  expect(result.memories).toBe(2);
  expect(result.researchSessions).toBe(3);
  expect(has("rpc", "claim_owner_key_import", { p_owner_key: owner })).toBe(true);
});
test("new memories always set the verified account id", async () => {
  await store.createMemory(client, userId, { content: "Goal", category: "Goals", status: "confirmed", source: "manual" });
  const row = calls.flat().find((step) => step.method === "insert")?.args[0] as Record<string, unknown>;
  expect(row["user_id"]).toBe(userId);
});
test("backup keys use the existing 16–64 character capability format", () => {
  expect(ownerKeySchema.safeParse("a".repeat(16)).success).toBe(true);
  expect(ownerKeySchema.safeParse("a".repeat(64)).success).toBe(true);
  expect(ownerKeySchema.safeParse("a".repeat(15)).success).toBe(false);
  expect(ownerKeySchema.safeParse("a".repeat(65)).success).toBe(false);
  expect(ownerKeySchema.safeParse("invalid/key-123456").success).toBe(false);
});