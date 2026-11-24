// Server-only Brain memory store. Single source of truth: brain_memories.
// Every query is scoped to the caller's owner key.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { generateAiText } from "./provider-router.server";
import { BRAIN_LIST_LIMIT } from "./brain-preservation";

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

export async function listMemories(owner: string, trash = false): Promise<BrainMemory[]> {
  const rows: BrainMemory[] = [];
  for (let offset = 0; offset < BRAIN_LIST_LIMIT; offset += 500) {
    let query = supabaseAdmin.from("brain_memories").select(COLS).eq("owner_key", owner);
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

export async function exportMemories(owner: string) {
  const rows: BrainMemory[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabaseAdmin.from("brain_memories").select(COLS)
      .eq("owner_key", owner).order("id").range(offset, offset + 499);
    if (error) throw new Error("Could not prepare backup.");
    rows.push(...(data ?? []) as BrainMemory[]);
    if ((data?.length ?? 0) < 500) return rows;
  }
}

export async function previewOwnerKey(owner: string) {
  const memories = await supabaseAdmin.from("brain_memories").select("id", { count: "exact", head: true }).eq("owner_key", owner);
  const sessions = await supabaseAdmin.from("research_sessions").select("id", { count: "exact", head: true }).eq("owner_key", owner);
  if (memories.error || sessions.error) throw new Error("Could not check this key. Try again.");
  const counts = { memories: memories.count ?? 0, researchSessions: sessions.count ?? 0 };
  if (counts.memories + counts.researchSessions === 0) throw new Error("Unknown key. No Brain memories or research sessions were found.");
  return counts;
}

export async function createMemory(
  owner: string,
  input: { content: string; category: BrainCategory; status: "confirmed" | "suggested"; source: "manual" | "deep_research"; sessionId?: string | null },
) {
  const { error } = await supabaseAdmin.from("brain_memories").insert({
    owner_key: owner,
    content: input.content,
    category: input.category,
    status: input.status,
    source: input.source,
    research_session_id: input.sessionId ?? null,
  });
  return !error;
}

export async function updateMemory(owner: string, id: string, patch: { content?: string; category?: BrainCategory; pinned?: boolean; status?: "confirmed" }) {
  const { error } = await supabaseAdmin
    .from("brain_memories")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("owner_key", owner).is("deleted_at", null).select("id");
  return !error;
}

export async function deleteMemory(owner: string, id: string) {
  const { data, error } = await supabaseAdmin.from("brain_memories")
    .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", id).eq("owner_key", owner).is("deleted_at", null).select("id");
  return !error && !!data?.length;
}

export async function restoreMemory(owner: string, id: string) {
  const { data, error } = await supabaseAdmin.from("brain_memories")
    .update({ deleted_at: null, updated_at: new Date().toISOString() })
    .eq("id", id).eq("owner_key", owner).not("deleted_at", "is", null).select("id");
  return !error && !!data?.length;
}

export async function permanentlyDeleteMemory(owner: string, id: string, suggested = false) {
  let query = supabaseAdmin.from("brain_memories").delete().eq("id", id).eq("owner_key", owner);
  query = suggested ? query.eq("status", "suggested").is("deleted_at", null) : query.not("deleted_at", "is", null);
  const { data, error } = await query.select("id");
  return !error && !!data?.length;
}

export async function savedNewsUrls(owner: string, urls: string[]) {
  if (urls.length === 0) return [];
  const { data, error } = await supabaseAdmin.from("brain_memories")
    .select("source_url").eq("owner_key", owner).is("deleted_at", null).in("source_url", urls);
  if (error) throw new Error("Could not load saved stories.");
  return (data ?? []).flatMap((row) => row.source_url ? [row.source_url] : []);
}

export async function saveNewsMemory(owner: string, content: string, category: BrainCategory, sourceUrl: string) {
  // The owner/link unique index handles repeat taps and concurrent saves atomically.
  const { error } = await supabaseAdmin.from("brain_memories").insert({
    owner_key: owner, content, category, source_url: sourceUrl,
    status: "confirmed", source: "daily_brief", pinned: false,
  });
  if (!error) return true;
  if (error.code !== "23505") return false;
  // Preserve the original content, category, pin and creation date on re-save.
  const restored = await supabaseAdmin.from("brain_memories")
    .update({ deleted_at: null, updated_at: new Date().toISOString() })
    .eq("owner_key", owner).eq("source_url", sourceUrl).not("deleted_at", "is", null);
  return !restored.error;
}

/** Only CONFIRMED memories are ever used as AI context. */
export async function confirmedContext(owner: string): Promise<string> {
  const { data } = await supabaseAdmin
    .from("brain_memories")
    .select("content, category")
    .eq("owner_key", owner)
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

/**
 * Runs once per finished session (re-runs only if the session grew since the
 * last analysis). One small AI call; creates at most one SUGGESTED memory.
 */
export async function analyzeSession(owner: string, sessionId: string): Promise<"suggested" | "none" | "skipped"> {
  const { data: row } = await supabaseAdmin
    .from("research_sessions")
    .select("id, title, messages, brain_analyzed_count")
    .eq("owner_key", owner)
    .eq("id", sessionId)
    .maybeSingle();
  if (!row) return "skipped";
  const messages = (row.messages as { role: string; content: string; result?: { overview?: string; key_findings?: string[] } }[]) ?? [];
  if (messages.length === 0 || messages.length <= (row.brain_analyzed_count ?? 0)) return "skipped";

  // Claim first so concurrent calls don't double-analyze.
  const { data: claimed } = await supabaseAdmin
    .from("research_sessions")
    .update({ brain_analyzed_count: messages.length })
    .eq("id", sessionId)
    .eq("owner_key", owner)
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
    await createMemory(owner, { content, category, status: "suggested", source: "deep_research", sessionId });
    return "suggested";
  } catch {
    // Allow a later retry if the AI call failed.
    await supabaseAdmin.from("research_sessions").update({ brain_analyzed_count: row.brain_analyzed_count ?? 0 }).eq("id", sessionId).eq("owner_key", owner);
    return "skipped";
  }
}

/** Analyze sessions idle for 10+ minutes that grew since last analysis (max 3 per call). */
export async function analyzeIdleSessions(owner: string) {
  const cutoff = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data } = await supabaseAdmin
    .from("research_sessions")
    .select("id, messages, brain_analyzed_count")
    .eq("owner_key", owner)
    .lt("updated_at", cutoff)
    .order("updated_at", { ascending: false })
    .limit(20);
  const pending = (data ?? []).filter((r) => ((r.messages as unknown[]) ?? []).length > (r.brain_analyzed_count ?? 0)).slice(0, 3);
  for (const r of pending) await analyzeSession(owner, r.id);
}
