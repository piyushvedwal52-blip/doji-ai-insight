// Server-only persistence for the Daily Brief. Each finished category is saved
// once per Asia/Kolkata date. Failed categories are never saved.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { BriefCategoryResult, BriefItem } from "./daily-brief-live.server";

const TIME_ZONE = "Asia/Kolkata";

/** Current date in Asia/Kolkata as YYYY-MM-DD. */
export function briefDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Saved categories for today. Older days stay untouched in the table. */
export async function loadSavedBrief(date: string): Promise<BriefCategoryResult[]> {
  const { data, error } = await supabaseAdmin
    .from("daily_brief_cache")
    .select("category, status, items")
    .eq("brief_date", date);

  if (error) {
    console.error("[daily-brief-store] load failed", error.message);
    return [];
  }

  return (data ?? []).map((row) => ({
    category: row.category as BriefCategoryResult["category"],
    status: row.status as "ok" | "empty",
    ...(row.status === "empty"
      ? { message: "No verified news was found for this category at the moment." }
      : {}),
    items: (row.items as unknown as BriefItem[]) ?? [],
  }));
}

/** Saves one finished category. Failed categories are skipped entirely. */
export async function saveBriefCategory(date: string, result: BriefCategoryResult): Promise<void> {
  if (result.status === "failed") return;

  const { error } = await supabaseAdmin.from("daily_brief_cache").upsert(
    {
      brief_date: date,
      category: result.category,
      status: result.status,
      items: result.items as unknown as never,
    },
    { onConflict: "brief_date,category" },
  );

  if (error) console.error("[daily-brief-store] save failed", error.message);
}
