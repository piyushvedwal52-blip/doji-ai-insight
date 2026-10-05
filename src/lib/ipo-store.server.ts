// Server-only IPO persistence: create/update by unique symbol+exchange, daily
// expiry cleanup, manual delete tombstones, and read helpers for UI and chat.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { NormalizedIpo } from "./ipo-provider.server";

const EXPIRY_DAYS = 15;

export type StoredIpo = {
  id: string;
  symbol: string;
  slug: string | null;
  exchange: string;
  company_name: string;
  ipo_type: string;
  status: string;
  sector: string | null;
  description: string | null;
  logo_url: string | null;
  open_date: string | null;
  close_date: string | null;
  listing_date: string | null;
  price_band: string | null;
  issue_size: string | null;
  amount_raised: string | null;
  fresh_issue: string | null;
  offer_for_sale: string | null;
  total_shares: string | null;
  lot_size: number | null;
  face_value: string | null;
  revenue: string | null;
  revenue_growth: string | null;
  net_profit: string | null;
  profit_growth: string | null;
  debt: string | null;
  financials_source: string | null;
  use_of_funds: string[];
  key_risks: string[];
  official_url: string | null;
  prospectus_url: string | null;
  exchange_info_url: string | null;
  expiry_date: string | null;
};

const COLUMNS =
  "id, symbol, slug, exchange, company_name, ipo_type, status, sector, description, logo_url, open_date, close_date, listing_date, price_band, issue_size, amount_raised, fresh_issue, offer_for_sale, total_shares, lot_size, face_value, revenue, revenue_growth, net_profit, profit_growth, debt, financials_source, use_of_funds, key_risks, official_url, prospectus_url, exchange_info_url, expiry_date";

function addDays(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

/** Provider expiry when given, else listing date + 15 days, else close + 15. */
function expiryDate(ipo: NormalizedIpo): string | null {
  if (ipo.expiryDate) return ipo.expiryDate;
  if (ipo.listingDate) return addDays(ipo.listingDate, EXPIRY_DAYS);
  if (ipo.closeDate) return addDays(ipo.closeDate, EXPIRY_DAYS);
  return null;
}

function row(ipo: NormalizedIpo): Record<string, unknown> {
  return {
    provider_id: ipo.providerId,
    symbol: ipo.symbol,
    slug: ipo.slug,
    exchange: ipo.exchange,
    company_name: ipo.companyName,
    ipo_type: ipo.ipoType,
    status: ipo.status,
    sector: ipo.sector,
    description: ipo.description,
    logo_url: ipo.logoUrl,
    open_date: ipo.openDate,
    close_date: ipo.closeDate,
    listing_date: ipo.listingDate,
    price_band: ipo.priceBand,
    issue_size: ipo.issueSize,
    amount_raised: ipo.amountRaised,
    fresh_issue: ipo.freshIssue,
    offer_for_sale: ipo.offerForSale,
    total_shares: ipo.totalShares,
    lot_size: ipo.lotSize,
    face_value: ipo.faceValue,
    revenue: ipo.revenue,
    revenue_growth: ipo.revenueGrowth,
    net_profit: ipo.netProfit,
    profit_growth: ipo.profitGrowth,
    debt: ipo.debt,
    financials_source: ipo.financialsSource,
    use_of_funds: ipo.useOfFunds,
    key_risks: ipo.keyRisks,
    official_url: ipo.officialUrl,
    prospectus_url: ipo.prospectusUrl,
    exchange_info_url: ipo.exchangeInfoUrl,
    expiry_date: expiryDate(ipo),
  };
}

const isEmpty = (value: unknown) =>
  value === null ||
  value === undefined ||
  (typeof value === "string" && value.trim() === "") ||
  (Array.isArray(value) && value.length === 0);

/**
 * Create or update by symbol + exchange. Never creates duplicates and never
 * overwrites an existing valid value with an empty one.
 */
export async function upsertIpos(ipos: NormalizedIpo[]): Promise<{ created: number; updated: number }> {
  let created = 0;
  let updated = 0;

  for (const ipo of ipos) {
    const { data: existing, error: readError } = await supabaseAdmin
      .from("ipos")
      .select("id, deleted_at")
      .eq("symbol", ipo.symbol)
      .eq("exchange", ipo.exchange)
      .maybeSingle();

    if (readError) {
      console.error("[ipo-store] lookup failed", readError.message);
      continue;
    }

    const next = row(ipo);

    if (!existing) {
      const { error } = await supabaseAdmin.from("ipos").insert(next as never);
      if (error) console.error("[ipo-store] insert failed", error.message);
      else created += 1;
      continue;
    }

    // A manually deleted IPO stays removed.
    if (existing.deleted_at) continue;

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString(), last_synced_at: new Date().toISOString() };
    for (const [column, value] of Object.entries(next)) {
      if (!isEmpty(value)) patch[column] = value;
    }
    // Status is always date-derived, so it may legitimately change.
    patch["status"] = next["status"];

    const { error } = await supabaseAdmin.from("ipos").update(patch as never).eq("id", existing.id);
    if (error) console.error("[ipo-store] update failed", error.message);
    else updated += 1;
  }

  return { created, updated };
}

/** Daily cleanup: removes IPOs whose expiry date has passed. */
export async function removeExpiredIpos(): Promise<number> {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabaseAdmin
    .from("ipos")
    .delete()
    .lt("expiry_date", today)
    .is("deleted_at", null)
    .select("id");

  if (error) {
    console.error("[ipo-store] expiry cleanup failed", error.message);
    return 0;
  }
  return data?.length ?? 0;
}

/** Manual delete: the IPO disappears and is never recreated by a later sync. */
export async function deleteIpoById(id: string): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from("ipos")
    .update({ deleted_at: new Date().toISOString() } as never)
    .eq("id", id);

  if (error) {
    console.error("[ipo-store] delete failed", error.message);
    return false;
  }
  return true;
}

/** Today's date (YYYY-MM-DD) in India, where these IPOs trade. */
export function istToday(): string {
  return new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
}

/** Status from the stored dates; the stored value is only a fallback when dates are missing. */
export function deriveIpoStatus(
  open: string | null,
  close: string | null,
  fallback: string,
  today: string = istToday(),
): string {
  if (open && today < open) return "Upcoming";
  if (open && close && today >= open && today <= close) return "Open";
  if (close && today > close) return "Closed";
  return fallback;
}

function normalizeRow(record: Record<string, unknown>): StoredIpo {
  return {
    ...record,
    status: deriveIpoStatus(
      (record["open_date"] as string | null) ?? null,
      (record["close_date"] as string | null) ?? null,
      String(record["status"] ?? "Upcoming"),
    ),
    use_of_funds: Array.isArray(record["use_of_funds"]) ? (record["use_of_funds"] as string[]) : [],
    key_risks: Array.isArray(record["key_risks"]) ? (record["key_risks"] as string[]) : [],
  } as StoredIpo;
}

/** Daily: rewrite any stored status that no longer matches its dates. */
export async function refreshStoredStatuses(): Promise<number> {
  const { data, error } = await supabaseAdmin
    .from("ipos")
    .select("id, status, open_date, close_date")
    .is("deleted_at", null);
  if (error) {
    console.error("[ipo-store] status refresh read failed", error.message);
    return 0;
  }
  let changed = 0;
  for (const ipo of data ?? []) {
    const next = deriveIpoStatus(ipo.open_date, ipo.close_date, ipo.status);
    if (next === ipo.status) continue;
    const { error: updateError } = await supabaseAdmin.from("ipos").update({ status: next } as never).eq("id", ipo.id);
    if (updateError) console.error("[ipo-store] status refresh failed", updateError.message);
    else changed += 1;
  }
  return changed;
}

/** Every active IPO, upcoming first, then open, then closed. */
export async function listIpos(): Promise<StoredIpo[]> {
  const { data, error } = await supabaseAdmin
    .from("ipos")
    .select(COLUMNS)
    .is("deleted_at", null)
    .order("open_date", { ascending: true, nullsFirst: false });

  if (error) {
    console.error("[ipo-store] list failed", error.message);
    return [];
  }
  return (data ?? []).map((record) => normalizeRow(record as Record<string, unknown>));
}

/** One IPO by its row id. */
export async function getIpoById(id: string): Promise<StoredIpo | null> {
  const { data, error } = await supabaseAdmin
    .from("ipos")
    .select(COLUMNS)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    console.error("[ipo-store] read failed", error.message);
    return null;
  }
  return data ? normalizeRow(data as Record<string, unknown>) : null;
}

/** Has today's sync already been attempted? Keeps page loads off the provider. */
export async function syncAttemptedToday(): Promise<boolean> {
  const today = new Date().toISOString().slice(0, 10);
  const { data } = await supabaseAdmin
    .from("ipo_sync_state")
    .select("last_attempt_date")
    .eq("id", true)
    .maybeSingle();
  return data?.last_attempt_date === today;
}

export async function markSyncAttempt(success: boolean): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await supabaseAdmin.from("ipo_sync_state").upsert(
    {
      id: true,
      last_attempt_date: now.slice(0, 10),
      ...(success ? { last_success_at: now } : { last_error_at: now }),
    } as never,
    { onConflict: "id" },
  );
  if (error) console.error("[ipo-store] sync state write failed", error.message);
}
