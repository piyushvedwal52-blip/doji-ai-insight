import { createClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";

import type { Database } from "@/integrations/supabase/types";

export type DailyBriefItem = {
  id: string;
  category: string;
  headline_english: string;
  headline_hindi: string;
  headline_hinglish: string;
  summary_english: string;
  summary_hindi: string;
  summary_hinglish: string;
  source_name: string;
  published_at: string;
};

export const getDailyBriefItems = createServerFn({ method: "GET" }).handler(async () => {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"];
  if (!key || !url) throw new Error("Daily Brief storage is not configured.");

  const client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });

  const { data, error } = await client
    .from("daily_brief_items")
    .select(
      "id, category, headline_english, headline_hindi, headline_hinglish, summary_english, summary_hindi, summary_hinglish, source_name, published_at",
    )
    .eq("verified", true)
    .order("published_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as DailyBriefItem[];
});