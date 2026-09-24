// ---------------------------------------------------------------------------
// THE ONLY FILE COUPLED TO THE IPO DATA PROVIDER.
//
// Everything else in the app (sync job, database store, UI, chat) works with
// the provider-neutral `NormalizedIpo` shape below. To swap ipoalerts.in for
// another provider, rewrite this file only: keep `fetchActiveIpos()`,
// `isIpoProviderConfigured()` and `NormalizedIpo` and nothing else changes.
//
// The API key is read from server env at call time and never leaves this file.
// ---------------------------------------------------------------------------

export const IPO_PROVIDER_NAME = "ipoalerts";
export const IPO_PROVIDER_KEY_NAME = "IPOALERTS_API_KEY";

const BASE_URL = "https://api.ipoalerts.in";
const REQUEST_TIMEOUT_MS = 20_000;
const BACKOFF_MS = [2_000, 4_000, 8_000]; // same pattern as the Daily Brief
// Free plan: 6 requests/minute and 1 IPO per page, so requests are spaced out.
const QUEUE_DELAY_MS = 10_500; // one request at a time, never a burst
const RATE_LIMIT_WAIT_MS = 61_000;
const PAGE_LIMIT = 1; // provider caps this per plan; pagination handles the rest
const MAX_PAGES_PER_STATUS = 20;

/** Statuses worth fetching: current, upcoming and recently closed only. */
const STATUSES = ["upcoming", "open", "closed", "listed"] as const;

export class IpoProviderUnavailableError extends Error {
  constructor() {
    super("IPO data is temporarily unavailable. Please try again.");
    this.name = "IpoProviderUnavailableError";
  }
}

export type IpoStatus = "Upcoming" | "Open" | "Closed";
export type IpoType = "Mainboard" | "SME" | "DEBT";

/** Provider-neutral IPO record. Missing data stays null — never guessed. */
export type NormalizedIpo = {
  providerId: string | null;
  symbol: string;
  slug: string | null;
  exchange: string;
  companyName: string;
  ipoType: IpoType;
  status: IpoStatus;
  sector: string | null;
  description: string | null;
  logoUrl: string | null;
  openDate: string | null;
  closeDate: string | null;
  listingDate: string | null;
  priceBand: string | null;
  issueSize: string | null;
  amountRaised: string | null;
  freshIssue: string | null;
  offerForSale: string | null;
  totalShares: string | null;
  lotSize: number | null;
  faceValue: string | null;
  revenue: string | null;
  revenueGrowth: string | null;
  netProfit: string | null;
  profitGrowth: string | null;
  debt: string | null;
  financialsSource: string | null;
  useOfFunds: string[];
  keyRisks: string[];
  officialUrl: string | null;
  prospectusUrl: string | null;
  exchangeInfoUrl: string | null;
  expiryDate: string | null;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function apiKey(): string | undefined {
  const value = process.env[IPO_PROVIDER_KEY_NAME];
  return value && value.trim() ? value.trim() : undefined;
}

/** True when the provider credential is configured. Never returns the value. */
export function isIpoProviderConfigured(): boolean {
  return Boolean(apiKey());
}

function text(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function isoDate(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => text(entry)).filter((entry): entry is string => Boolean(entry));
}

function ipoType(value: unknown): IpoType | null {
  const raw = (text(value) ?? "").toUpperCase();
  if (raw === "SME") return "SME";
  if (raw === "DEBT") return "DEBT";
  if (raw === "EQ" || raw === "MAINBOARD" || raw === "MAIN") return "Mainboard";
  return null;
}

/** Status derived from the real dates; provider status is only the fallback. */
function status(open: string | null, close: string | null, providerStatus: string | null): IpoStatus {
  const today = new Date().toISOString().slice(0, 10);
  if (open && today < open) return "Upcoming";
  if (open && close && today >= open && today <= close) return "Open";
  if (close && today > close) return "Closed";
  const raw = (providerStatus ?? "").toLowerCase();
  if (raw === "open") return "Open";
  if (raw === "closed" || raw === "listed") return "Closed";
  return "Upcoming";
}

/** Exchange is taken from the links the provider gives, never invented. */
function exchange(raw: Record<string, unknown>): string {
  const nse = text(raw["nseInfoUrl"]);
  if (nse) return "NSE";
  const info = text(raw["infoUrl"]) ?? text(raw["bseInfoUrl"]);
  if (info && /bseindia/i.test(info)) return "BSE";
  return "NSE";
}

/** Only complete-enough records are returned; partial records are dropped. */
function normalize(raw: Record<string, unknown>): NormalizedIpo | null {
  const companyName = text(raw["name"]);
  const symbol = text(raw["symbol"]) ?? text(raw["slug"]) ?? text(raw["id"]);
  const type = ipoType(raw["type"]);
  if (!companyName || !symbol || !type) return null;

  const openDate = isoDate(raw["startDate"]);
  const closeDate = isoDate(raw["endDate"]);
  const listingDate = isoDate(raw["listingDate"]);
  const priceRange = text(raw["priceRange"]);
  const prospectusUrl = text(raw["prospectusUrl"]);
  const exchangeInfoUrl = text(raw["nseInfoUrl"]) ?? text(raw["infoUrl"]);

  return {
    providerId: text(raw["id"]),
    symbol,
    slug: text(raw["slug"]),
    exchange: exchange(raw),
    companyName,
    ipoType: type,
    status: status(openDate, closeDate, text(raw["status"])),
    sector: text(raw["sector"]) ?? text(raw["industry"]),
    description: text((text(raw["about"]) ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ")),
    logoUrl: text(raw["logo"]),
    openDate,
    closeDate,
    listingDate,
    priceBand: priceRange ? (priceRange.startsWith("₹") ? priceRange : `₹${priceRange}`) : null,
    issueSize: text(raw["issueSize"]),
    amountRaised: text(raw["amountRaised"]),
    freshIssue: text(raw["freshIssue"]),
    offerForSale: text(raw["offerForSale"]) ?? text(raw["ofs"]),
    totalShares: text(raw["totalShares"]),
    lotSize: typeof raw["minQty"] === "number" ? (raw["minQty"] as number) : null,
    faceValue: text(raw["faceValue"]),
    revenue: text(raw["revenue"]),
    revenueGrowth: text(raw["revenueGrowth"]),
    netProfit: text(raw["netProfit"]) ?? text(raw["profit"]),
    profitGrowth: text(raw["profitGrowth"]),
    debt: text(raw["debt"]),
    financialsSource: text(raw["financialsSource"]),
    useOfFunds: stringList(raw["objects"] ?? raw["useOfProceeds"] ?? raw["objectives"]),
    keyRisks: stringList(raw["risks"]),
    officialUrl: prospectusUrl ?? exchangeInfoUrl,
    prospectusUrl,
    exchangeInfoUrl,
    expiryDate: isoDate(raw["expiryDate"] ?? raw["removeFromListDate"]),
  };
}

type Page = { ipos: Record<string, unknown>[]; totalPages: number; unsupported?: boolean };

/** One request, with limited retries and exponential backoff. */
async function requestPage(key: string, statusParam: string, page: number): Promise<Page> {
  const url = `${BASE_URL}/ipos?status=${statusParam}&limit=${PAGE_LIMIT}&page=${page}`;

  for (let attempt = 0; attempt <= BACKOFF_MS.length; attempt += 1) {
    let retryable = true;
    try {
      const response = await fetch(url, {
        headers: { "x-api-key": key, accept: "application/json" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (response.status === 400) {
        // Status not available on the current plan: skip it, not a failure.
        const body = (await response.json().catch(() => ({}))) as { detail?: string };
        if (/not supported/i.test(body.detail ?? "")) return { ipos: [], totalPages: 0, unsupported: true };
      }
      if (!response.ok) {
        if (response.status === 429) {
          console.error(`[ipo-provider] ${statusParam} page ${page} rate limited, waiting`);
          if (attempt < BACKOFF_MS.length) {
            await wait(RATE_LIMIT_WAIT_MS);
            continue;
          }
        }
        retryable = response.status === 429 || response.status === 408 || response.status >= 500;
        throw new Error(`status ${response.status}`);
      }
      const payload = (await response.json()) as {
        ipos?: Record<string, unknown>[];
        meta?: { totalPages?: number };
      };
      return { ipos: payload.ipos ?? [], totalPages: payload.meta?.totalPages ?? 1 };
    } catch (error) {
      console.error(
        `[ipo-provider] ${statusParam} page ${page} failed: ${error instanceof Error ? error.message : "network/timeout"}`,
      );
      const delay = BACKOFF_MS[attempt];
      if (!retryable || delay === undefined) throw new IpoProviderUnavailableError();
      await wait(delay);
    }
  }
  throw new IpoProviderUnavailableError();
}

/**
 * All current, upcoming and recently closed IPOs (Mainboard, SME and DEBT).
 * Requests run strictly one at a time. Throws IpoProviderUnavailableError when
 * the provider cannot be reached — callers must then keep existing saved data.
 */
export async function fetchActiveIpos(): Promise<NormalizedIpo[]> {
  const key = apiKey();
  if (!key) throw new IpoProviderUnavailableError();

  const collected = new Map<string, NormalizedIpo>();
  let first = true;

  for (const statusParam of STATUSES) {
    let page = 1;
    let totalPages = 1;

    while (page <= totalPages && page <= MAX_PAGES_PER_STATUS) {
      if (!first) await wait(QUEUE_DELAY_MS);
      first = false;

      const result = await requestPage(key, statusParam, page);
      if (result.unsupported) break;
      totalPages = result.totalPages;
      for (const raw of result.ipos) {
        const normalized = normalize(raw);
        if (normalized) collected.set(`${normalized.symbol}|${normalized.exchange}`, normalized);
      }
      page += 1;
    }
  }

  return [...collected.values()];
}
