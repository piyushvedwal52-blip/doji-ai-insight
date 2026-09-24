import { cn } from "@/lib/utils";

export type IpoRecord = {
  id: string;
  symbol: string;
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
};

/** Provider descriptions sometimes contain HTML markup; show plain text only. */
export function plainText(value: string | null) {
  if (!value) return null;
  const cleaned = value.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  return cleaned || null;
}

export function formatDate(value: string | null) {
  if (!value) return null;
  return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function IpoLogo({ ipo, size = "md" }: { ipo: Pick<IpoRecord, "logo_url" | "company_name">; size?: "md" | "lg" }) {
  const initials = ipo.company_name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
  const box = size === "lg" ? "size-16 text-lg" : "size-11 text-sm";
  if (ipo.logo_url) {
    return (
      <div className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-background p-1", box)}>
        <img src={ipo.logo_url} alt={`${ipo.company_name} logo`} className="size-full object-contain" loading="lazy" />
      </div>
    );
  }
  return (
    <div className={cn("flex shrink-0 items-center justify-center rounded-md bg-accent font-bold text-primary", box)}>
      {initials}
    </div>
  );
}

export function Pill({ children, strong }: { children: React.ReactNode; strong?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold",
        strong ? "bg-primary text-primary-foreground" : "bg-accent text-primary",
      )}
    >
      {children}
    </span>
  );
}

export function Field({ label, value }: { label: string; value: React.ReactNode | null | undefined }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate text-sm font-bold text-foreground">{value}</dd>
    </div>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-accent", className)} />;
}
