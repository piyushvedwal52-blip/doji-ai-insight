// Server-only Brain memory store. Single source of truth: brain_memories.
// The authenticated client enforces RLS; userId comes only from verified auth.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { generateAiText } from "./provider-router.server";
import { BRAIN_LIST_LIMIT } from "./brain-preservation";

type UserClient = SupabaseClient<Database>;

export const BRAIN_CATEGORIES = ["Goals", "Projects", "Preferences", "Interests", "Business Ideas", "Investments"] as const;
export type BrainCategory = (typeof BRAIN_CATEGORIES)[number];

export type BrainMemory = {
  id: string;
  content: string;
  category: BrainCategory;
  status: "confirmed" | "suggested";
  source: "manual" | "deep_research" | "daily_brief";
  research_session_id: string | null;
  pinned: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  source_url: string | null;
};

const COLS = "id, content, category, status, source, research_session_id, pinned, created_at, updated_at, deleted_at, source_url";

export async function listMemories(client: UserClient, userId: string, trash = false): Promise<BrainMemory[]> {
  const rows: BrainMemory[] = [];
  for (let offset = 0; offset < BRAIN_LIST_LIMIT; offset += 500) {
    let query = client.from("brain_memories").select(COLS).eq("user_id", userId);
    query = trash ? query.not("deleted_at", "is", null) : query.is("deleted_at", null);
    const { data, error } = await query.order("pinned", { ascending: false })
      .order("created_at", { ascending: false }).order("id", { ascending: false })
      .range(offset, offset + 499);
    if (error) throw new Error("Could not load Brain.");
    rows.push(...(data ?? []) as BrainMemory[]);
    if ((data?.length ?? 0) < 500) break;
  }
  return rows;
}

export async function exportMemories(client: UserClient, userId: string) {
  const rows: BrainMemory[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await client.from("brain_memories").select(COLS)
      .eq("user_id", userId).order("id").range(offset, offset + 499);
    if (error) throw new Error("Could not prepare backup.");
    rows.push(...(data ?? []) as BrainMemory[]);
    if ((data?.length ?? 0) < 500) return rows;
  }
}

type ImportCounts = { memories: number; researchSessions: number; totalMemories: number; totalResearchSessions: number };

function importCounts(value: unknown): ImportCounts {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return {
    memories: Number(row["memories"] ?? 0),
    researchSessions: Number(row["researchSessions"] ?? 0),
    totalMemories: Number(row["totalMemories"] ?? 0),
    totalResearchSessions: Number(row["totalResearchSessions"] ?? 0),
  };
}

export async function previewOwnerKey(client: UserClient, owner: string): Promise<ImportCounts> {
  const { data, error } = await client.rpc("preview_owner_key_import", { p_owner_key: owner });
  if (error) throw new Error(error.message.includes("Unknown") ? "Unknown key. No unclaimed Brain or research data was found." : error.message);
  return importCounts(data);
}

export async function claimOwnerKey(client: UserClient, owner: string) {
  const { data, error } = await client.rpc("claim_owner_key_import", { p_owner_key: owner });
  if (error) throw new Error("Could not import this backup key. Please try again.");
  return importCounts(data);
}

export async function createMemory(
  client: UserClient,
  userId: string,
  input: { content: string; category: BrainCategory; status: "confirmed" | "suggested"; source: "manual" | "deep_research"; sessionId?: string | null },
) {
  const { error } = await client.from("brain_memories").insert({
    owner_key: userId,
    user_id: userId,
    content: input.content,
    category: input.category,
    status: input.status,
    source: input.source,
    research_session_id: input.sessionId ?? null,
  });
  return !error;
}

export async function updateMemory(client: UserClient, userId: string, id: string, patch: { content?: string; category?: BrainCategory; pinned?: boolean; status?: "confirmed" }) {
  const { error } = await client
    .from("brain_memories")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId).is("deleted_at", null).select("id");
  return !error;
}

export async function deleteMemory(client: UserClient, userId: string, id: string) {
  const { data, error } = await client.from("brain_memories")
    .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", id).eq("user_id", userId).is("deleted_at", null).select("id");
  return !error && !!data?.length;
}

export async function restoreMemory(client: UserClient, userId: string, id: string) {
  const { data, error } = await client.from("brain_memories")
    .update({ deleted_at: null, updated_at: new Date().toISOString() })
    .eq("id", id).eq("user_id", userId).not("deleted_at", "is", null).select("id");
  return !error && !!data?.length;
}

export async function permanentlyDeleteMemory(client: UserClient, userId: string, id: string, suggested = false) {
  let query = client.from("brain_memories").delete().eq("id", id).eq("user_id", userId);
  query = suggested ? query.eq("status", "suggested").is("deleted_at", null) : query.not("deleted_at", "is", null);
  const { data, error } = await query.select("id");
  return !error && !!data?.length;
}

export async function savedNewsUrls(client: UserClient, userId: string, urls: string[]) {
  if (urls.length === 0) return [];
  const { data, error } = await client.from("brain_memories")
    .select("source_url").eq("user_id", userId).is("deleted_at", null).in("source_url", urls);
  if (error) throw new Error("Could not load saved stories.");
  return (data ?? []).flatMap((row) => row.source_url ? [row.source_url] : []);
}

export async function saveNewsMemory(client: UserClient, userId: string, content: string, category: BrainCategory, sourceUrl: string) {
  // A trashed save is restored first, preserving its content and metadata.
  const restored = await client.from("brain_memories")
    .update({ deleted_at: null, updated_at: new Date().toISOString() })
    .eq("user_id", userId).eq("source_url", sourceUrl).not("deleted_at", "is", null).select("id");
  if (restored.error) return false;
  if (restored.data?.length) return true;

  const { error } = await client.from("brain_memories").insert({
    owner_key: userId, user_id: userId, content, category, source_url: sourceUrl,
    status: "confirmed", source: "daily_brief", pinned: false,
  });
  // The active user/link unique index makes repeat taps and races idempotent.
  return !error || error.code === "23505";
}

/** Only CONFIRMED memories are ever used as AI context. */
export async function confirmedContext(client: UserClient, userId: string): Promise<string> {
  const { data } = await client
    .from("brain_memories")
    .select("content, category")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .eq("status", "confirmed")
    .order("pinned", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(30);
  return (data ?? []).map((m) => `- [${m.category}] ${m.content.slice(0, 500)}`).join("\n");
}

function parseJson(text: string): Record<string, unknown> | null {
  const match = text.replace(/```(?:json)?/gi, "").match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Runs once per finished session; re-runs only if the session grew. */
export async function analyzeSession(client: UserClient, userId: string, sessionId: string): Promise<"suggested" | "none" | "skipped"> {
  const { data: row } = await client
    .from("research_sessions")
    .select("id, title, messages, brain_analyzed_count")
    .eq("user_id", userId)
    .eq("id", sessionId)
    .maybeSingle();
  if (!row) return "skipped";
  const messages = (row.messages as { role: string; content: string; result?: { overview?: string; key_findings?: string[] } }[]) ?? [];
  if (messages.length === 0 || messages.length <= (row.brain_analyzed_count ?? 0)) return "skipped";

  const { data: claimed } = await client
    .from("research_sessions")
    .update({ brain_analyzed_count: messages.length })
    .eq("id", sessionId)
    .eq("user_id", userId)
    .eq("brain_analyzed_count", row.brain_analyzed_count ?? 0)
    .select("id");
  if (!claimed?.length) return "skipped";

  const transcript = messages
    .slice(-8)
    .map((m) => (m.role === "user" ? `User: ${m.content}` : `Assistant: ${m.result?.overview ?? m.content}`))
    .join("\n")
    .slice(0, 3500);

  try {
    const { text } = await generateAiText({
      jsonMode: true,
      system: [
        "You decide if a research conversation reveals something about the USER worth remembering long-term:",
        "a personal goal, project, preference, interest, business idea, or investment plan/strategy the user stated or is pursuing.",
        "Generic factual questions (news, definitions, lookups) are NOT worth remembering.",
        'Reply JSON only: {"remember":false} or {"remember":true,"category":"Goals|Projects|Preferences|Interests|Business Ideas|Investments","content":"one concise sentence about the user, max 200 chars"}',
      ].join("\n"),
      prompt: transcript,
    });
    const parsed = parseJson(text);
    if (!parsed || parsed["remember"] !== true) return "none";
    const category = BRAIN_CATEGORIES.find((c) => c === parsed["category"]) ?? "Interests";
    const content = typeof parsed["content"] === "string" ? parsed["content"].trim().slice(0, 500) : "";
    if (!content) return "none";
    await createMemory(client, userId, { content, category, status: "suggested", source: "deep_research", sessionId });
    return "suggested";
  } catch {
    await client.from("research_sessions").update({ brain_analyzed_count: row.brain_analyzed_count ?? 0 }).eq("id", sessionId).eq("user_id", userId);
    return "skipped";
  }
}

/** Analyze sessions idle for 10+ minutes that grew since last analysis (max 3 per call). */
export async function analyzeIdleSessions(client: UserClient, userId: string) {
  const cutoff = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data } = await client
    .from("research_sessions")
    .select("id, messages, brain_analyzed_count")
    .eq("user_id", userId)
    .lt("updated_at", cutoff)
    .order("updated_at", { ascending: false })
    .limit(20);
  const pending = (data ?? []).filter((r) => ((r.messages as unknown[]) ?? []).length > (r.brain_analyzed_count ?? 0)).slice(0, 3);
  for (const r of pending) await analyzeSession(client, userId, r.id);
}
