import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";

import { Field, formatDate, plainText, IpoLogo, type IpoRecord, Pill, SkeletonBlock } from "@/components/ipo-ui";
import { getIpo } from "@/lib/ipo.functions";

export const Route = createFileRoute("/ipo/$id")({
  head: () => ({ meta: [
    { title: "IPO Details — DOJI" }, { name: "description", content: "Full IPO details, financials and official documents on DOJI." },
    { property: "og:title", content: "IPO Details — DOJI" }, { property: "og:description", content: "Company overview, issue details and official IPO sources." },
    { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: IpoDetails,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-background p-5 shadow-card sm:p-6">
      <h2 className="font-display text-lg font-extrabold text-foreground">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-muted-foreground marker:text-primary">
      {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
  );
}

function IpoDetails() {
  const { id } = Route.useParams();
  const fetchIpo = useServerFn(getIpo);
  const [ipo, setIpo] = useState<IpoRecord | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    setIpo(undefined);
    fetchIpo({ data: { id } })
      .then((result) => active && setIpo(result.ipo as IpoRecord | null))
      .catch(() => active && setIpo(null));
    return () => {
      active = false;
    };
  }, [fetchIpo, id]);

  const back = (
    <Link to="/market-intelligence" className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline">
      <ArrowLeft className="size-4" /> Market Intelligence
    </Link>
  );

  if (ipo === undefined) {
    return (
      <div className="mx-auto max-w-[980px] space-y-5 p-4 sm:p-6 lg:p-8">
        {back}
        <SkeletonBlock className="h-24 w-full" />
        <SkeletonBlock className="h-48 w-full" />
        <SkeletonBlock className="h-32 w-full" />
      </div>
    );
  }

  if (!ipo) {
    return (
      <div className="mx-auto max-w-[980px] space-y-5 p-4 sm:p-6 lg:p-8">
        {back}
        <div className="rounded-lg border border-border bg-surface p-8">
          <h1 className="text-2xl font-extrabold text-foreground">IPO not available</h1>
          <p className="mt-2 text-sm text-muted-foreground">This IPO was removed or could not be loaded.</p>
        </div>
      </div>
    );
  }

  const officialUrl = ipo.official_url ?? ipo.prospectus_url ?? ipo.exchange_info_url;
  const source = ipo.financials_source;
  const withSource = (value: string | null) =>
    value ? (source ? <>{value} <span className="font-medium text-muted-foreground">— Source: {source}</span></> : value) : null;
  const hasFinancials = [ipo.revenue, ipo.revenue_growth, ipo.net_profit, ipo.profit_growth, ipo.debt].some(Boolean);

  return (
    <div className="mx-auto max-w-[980px] space-y-5 p-4 sm:p-6 lg:p-8">
      {back}

      <Section title="Company Overview">
        <div className="flex items-start gap-4">
          <IpoLogo ipo={ipo} size="lg" />
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-extrabold text-foreground">{ipo.company_name}</h1>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Pill strong>{ipo.ipo_type}</Pill>
              <Pill>{ipo.exchange}</Pill>
              {ipo.sector && <Pill>{ipo.sector}</Pill>}
            </div>
          </div>
        </div>
        {plainText(ipo.description) && <p className="mt-4 text-sm leading-6 text-muted-foreground">{plainText(ipo.description)}</p>}
      </Section>

      <Section title="IPO Details">
        <dl className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3">
          <Field label="Status" value={ipo.status} />
          <Field label="Open date" value={formatDate(ipo.open_date)} />
          <Field label="Close date" value={formatDate(ipo.close_date)} />
          <Field label="Listing date" value={formatDate(ipo.listing_date)} />
          <Field label="Price band" value={ipo.price_band} />
          <Field label="Issue size" value={ipo.issue_size} />
          <Field label="Amount raised" value={ipo.amount_raised} />
          <Field label="Fresh issue" value={ipo.fresh_issue} />
          <Field label="Offer for sale" value={ipo.offer_for_sale} />
          <Field label="Total shares" value={ipo.total_shares} />
          <Field label="Lot size" value={ipo.lot_size !== null ? `${ipo.lot_size} shares` : null} />
          <Field label="Face value" value={ipo.face_value} />
        </dl>
      </Section>

      {hasFinancials && (
        <Section title="Financial Snapshot">
          <dl className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
            <Field label="Revenue" value={withSource(ipo.revenue)} />
            <Field label="Revenue growth" value={ipo.revenue_growth} />
            <Field label="Net profit / loss" value={withSource(ipo.net_profit)} />
            <Field label="Profit growth" value={ipo.profit_growth} />
            <Field label="Debt" value={withSource(ipo.debt)} />
          </dl>
        </Section>
      )}

      {ipo.use_of_funds.length > 0 && <Section title="Use of IPO Funds"><List items={ipo.use_of_funds} /></Section>}
      {ipo.key_risks.length > 0 && <Section title="Key Risks"><List items={ipo.key_risks} /></Section>}

      {officialUrl && (
        <Section title="Official IPO Information">
          <a href={officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground shadow-blue hover:opacity-90">
            View Full IPO / Official Documents <ArrowUpRight className="size-4" />
          </a>
        </Section>
      )}
    </div>
  );
}
