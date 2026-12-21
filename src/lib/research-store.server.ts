// Server-only persistence for Deep Research. The authenticated client enforces
// RLS and every query is scoped to the verified user id.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type UserClient = SupabaseClient<Database>;

export type ResearchSource = "daily_brief" | "ipo" | "brain" | "past_research";

export type ResearchResult = {
  overview: string;
  key_findings: string[];
  analysis: { topic: string; summary: string; detail: string }[];
};

export type ResearchMessage = {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  sources_used: ResearchSource[];
  result?: ResearchResult;
  website_mode?: boolean;
  web_sources?: WebSource[];
  failover?: ResearchFailover;
};

export type WebSource = { title: string; url: string; domain: string; image_url?: string };
export type FailoverStep = { label: string; status: "Success" | "Failed" };
export type ResearchFailover = { tavily: FailoverStep[]; ai: FailoverStep[] };

export async function saveBrainNote(client: UserClient, userId: string, input: { content: string; note?: string | undefined; sessionId?: string | undefined }) {
  const { createMemory } = await import("./brain-store.server");
  const content = input.note ? `${input.content}\n\nNote: ${input.note}` : input.content;
  return createMemory(client, userId, { content, category: "Interests", status: "confirmed", source: "deep_research", sessionId: input.sessionId ?? null });
}

export type ResearchSession = {
  id: string;
  title: string;
  pinned: boolean;
  messages: ResearchMessage[];
  key_findings: string[];
  sources_used: ResearchSource[];
  created_at: string;
  updated_at: string;
};

export type ResearchSummary = Pick<ResearchSession, "id" | "title" | "pinned" | "created_at" | "updated_at">;

function toSession(row: Record<string, unknown>): ResearchSession {
  return {
    id: row["id"] as string,
    title: row["title"] as string,
    pinned: Boolean(row["pinned"]),
    messages: (row["messages"] as ResearchMessage[]) ?? [],
    key_findings: (row["key_findings"] as string[]) ?? [],
    sources_used: (row["sources_used"] as ResearchSource[]) ?? [],
    created_at: row["created_at"] as string,
    updated_at: row["updated_at"] as string,
  };
}

export async function listSessions(client: UserClient, userId: string): Promise<ResearchSummary[]> {
  const { data, error } = await client
    .from("research_sessions")
    .select("id, title, pinned, created_at, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (error) throw new Error("Could not load research history.");
  return data ?? [];
}

export async function getSession(client: UserClient, userId: string, id: string): Promise<ResearchSession | null> {
  const { data } = await client
    .from("research_sessions")
    .select("*")
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  return data ? toSession(data as Record<string, unknown>) : null;
}

export async function recentFindings(client: UserClient, userId: string, excludeId?: string) {
  let query = client
    .from("research_sessions")
    .select("id, title, key_findings")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(6);
  if (excludeId) query = query.neq("id", excludeId);
  const { data } = await query;
  return (data ?? []).slice(0, 5).map((row) => ({
    title: row.title,
    key_findings: ((row.key_findings as string[]) ?? []).slice(0, 5),
  }));
}

export async function saveSession(
  client: UserClient,
  userId: string,
  session: { id?: string | undefined; title: string; messages: ResearchMessage[]; key_findings: string[]; sources_used: ResearchSource[] },
): Promise<ResearchSession> {
  const payload = {
    title: session.title,
    messages: session.messages as unknown as never,
    key_findings: session.key_findings as unknown as never,
    sources_used: session.sources_used as unknown as never,
    updated_at: new Date().toISOString(),
  };
  // Updates never rewrite a legacy owner_key. New rows use the verified id as
  // the compatibility value for the retained legacy columns.
  const query = session.id
    ? client.from("research_sessions").update(payload).eq("id", session.id).eq("user_id", userId)
    : client.from("research_sessions").insert({ ...payload, owner_key: userId, user_id: userId });
  const { data, error } = await query.select("*").single();
  if (error || !data) throw new Error("Could not save research.");
  return toSession(data as Record<string, unknown>);
}

export async function renameSession(client: UserClient, userId: string, id: string, title: string) {
  const { error } = await client
    .from("research_sessions")
    .update({ title })
    .eq("id", id)
    .eq("user_id", userId);
  return !error;
}

export async function setPinned(client: UserClient, userId: string, id: string, pinned: boolean) {
  const { error } = await client
    .from("research_sessions")
    .update({ pinned })
    .eq("id", id)
    .eq("user_id", userId);
  return !error;
}

export async function deleteSession(client: UserClient, userId: string, id: string) {
  const { error } = await client.from("research_sessions").delete().eq("id", id).eq("user_id", userId);
  return !error;
}

const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 20;

/** Fixed hourly window per verified user. Returns false at the limit. */
export async function consumeRateLimit(client: UserClient, userId: string): Promise<boolean> {
  const windowStart = new Date(Math.floor(Date.now() / WINDOW_MS) * WINDOW_MS).toISOString();
  const { data } = await client
    .from("research_rate_limits")
    .select("count")
    .eq("user_id", userId)
    .eq("window_start", windowStart)
    .maybeSingle();
  const count = data?.count ?? 0;
  if (count >= MAX_PER_WINDOW) return false;
  const { error } = await client
    .from("research_rate_limits")
    .upsert({ owner_key: userId, user_id: userId, window_start: windowStart, count: count + 1 }, { onConflict: "owner_key,window_start" });
  return !error;
}
