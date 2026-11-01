// Server-only persistence for the Daily Brief. Each finished category is saved
// once per Asia/Kolkata date. Failed categories are never saved.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { needsTranslation, type BriefCategoryResult, type BriefItem } from "./daily-brief-live.server";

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
    items: ((row.items as unknown as BriefItem[]) ?? []).map((item) => ({
      ...item,
      needs_translation: needsTranslation(item),
    })),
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

/** Translates one saved category's flagged items once and saves them back. */
export async function translateSavedCategory(date: string, category: string): Promise<BriefCategoryResult | null> {
  const { translateFlaggedItems } = await import("./daily-brief-live.server");
  const saved = (await loadSavedBrief(date)).find((entry) => entry.category === category);
  if (!saved || saved.status !== "ok") return saved ?? null;
  const { items, changed } = await translateFlaggedItems(saved.items);
  const result = { ...saved, items };
  if (changed) await saveBriefCategory(date, result);
  return result;
}
