import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, EllipsisVertical, Info, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Field, formatDate, plainText, IpoLogo, type IpoRecord, Pill, SkeletonBlock } from "@/components/ipo-ui";
import { deleteIpo, listIpos } from "@/lib/ipo.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/market-intelligence")({
  head: () => ({ meta: [
    { title: "Market Intelligence — DOJI" }, { name: "description", content: "IPO tracking and verified market insights from DOJI." },
    { property: "og:title", content: "Market Intelligence — DOJI" }, { property: "og:description", content: "Track IPOs and market intelligence with DOJI." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: MarketIntelligence,
});

const SECTIONS = ["Upcoming", "Open", "Closed"] as const;

function MarketIntelligence() {
  const fetchList = useServerFn(listIpos);
  const removeIpo = useServerFn(deleteIpo);
  const [ipos, setIpos] = useState<IpoRecord[] | null>(null);
  const [configured, setConfigured] = useState(true);
  const [failed, setFailed] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<IpoRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    fetchList()
      .then((result) => {
        if (!active) return;
        setIpos(result.ipos as IpoRecord[]);
        setConfigured(result.providerConfigured);
      })
      .catch(() => active && (setFailed(true), setIpos([])));
    return () => {
      active = false;
    };
  }, [fetchList]);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const result = await removeIpo({ data: { id: pendingDelete.id } });
      if (result.ok) setIpos((current) => current?.filter((ipo) => ipo.id !== pendingDelete.id) ?? null);
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  }

  return (
    <div className="mx-auto max-w-[1380px] p-4 sm:p-6 lg:p-8">
      <header>
        <h1 className="font-display text-3xl font-extrabold text-foreground">Market Intelligence</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Indian IPOs — Mainboard and SME, from NSE and BSE.</p>
      </header>

      {!configured && (
        <p className="mt-5 flex items-center gap-2 rounded-md border border-border bg-surface px-4 py-3 text-sm text-muted-foreground">
          <Info className="size-4 text-primary" /> IPO data source is not connected yet, so new IPOs can't be fetched.
        </p>
      )}
      {failed && (
        <p className="mt-5 flex items-center gap-2 rounded-md border border-border bg-surface px-4 py-3 text-sm text-muted-foreground">
          <Info className="size-4 text-primary" /> IPOs could not be loaded right now. Please try again shortly.
        </p>
      )}

      <div className="mt-7 space-y-9">
        {SECTIONS.map((section) => {
          const items = ipos?.filter((ipo) => ipo.status === section) ?? [];
          const primary = section === "Upcoming";
          return (
            <section key={section} className={cn(primary && "rounded-lg border border-border bg-surface p-4 shadow-card sm:p-5")}>
              <div className="flex items-center gap-2.5">
                <h2 className={cn("font-display font-extrabold text-foreground", primary ? "text-xl" : "text-lg")}>{section}</h2>
                {ipos && <Pill strong={primary}>{items.length}</Pill>}
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {ipos === null
                  ? [0, 1, 2].map((key) => (
                      <div key={key} className="rounded-lg border border-border bg-background p-5 shadow-card">
                        <div className="flex gap-3"><SkeletonBlock className="size-11" /><div className="flex-1 space-y-2"><SkeletonBlock className="h-4 w-3/4" /><SkeletonBlock className="h-3 w-1/3" /></div></div>
                        <SkeletonBlock className="mt-4 h-10 w-full" />
                        <SkeletonBlock className="mt-4 h-16 w-full" />
                      </div>
                    ))
                  : items.map((ipo) => <IpoCard key={ipo.id} ipo={ipo} onDelete={() => setPendingDelete(ipo)} />)}
              </div>
              {ipos && items.length === 0 && (
                <p className="text-sm text-muted-foreground">No IPOs in this category right now.</p>
              )}
            </section>
          );
        })}
      </div>

      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4" role="dialog" aria-modal="true" aria-labelledby="delete-title">
          <div className="w-full max-w-sm rounded-lg border border-border bg-background p-6 shadow-card">
            <h2 id="delete-title" className="text-lg font-extrabold text-foreground">Delete this IPO?</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">{pendingDelete.company_name} will be removed permanently.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" disabled={deleting} onClick={() => setPendingDelete(null)} className="rounded-md border border-border px-4 py-2 text-sm font-bold text-foreground hover:bg-accent">Cancel</button>
              <button type="button" disabled={deleting} onClick={confirmDelete} className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60">{deleting ? "Deleting…" : "Delete"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function IpoCard({ ipo, onDelete }: { ipo: IpoRecord; onDelete: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  return (
    <article className="flex flex-col rounded-lg border border-border bg-background p-5 shadow-card">
      <div className="flex items-start gap-3">
        <IpoLogo ipo={ipo} />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-[15px] font-extrabold leading-5 text-foreground">{ipo.company_name}</h3>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <Pill strong>{ipo.ipo_type}</Pill>
            <Pill>{ipo.status}</Pill>
            {ipo.sector && <Pill>{ipo.sector}</Pill>}
          </div>
        </div>
        <div ref={menuRef} className="relative">
          <button type="button" aria-label="IPO options" onClick={() => setMenuOpen((open) => !open)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-primary">
            <EllipsisVertical className="size-4" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-8 z-10 w-36 rounded-md border border-border bg-background p-1 shadow-card">
              <button type="button" onClick={() => { setMenuOpen(false); onDelete(); }} className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-sm font-semibold text-foreground hover:bg-accent">
                <Trash2 className="size-4 text-primary" /> Delete IPO
              </button>
            </div>
          )}
        </div>
      </div>

      {plainText(ipo.description) && <p className="mt-3 line-clamp-3 text-sm leading-5 text-muted-foreground">{plainText(ipo.description)}</p>}

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
        <Field label="Opens" value={formatDate(ipo.open_date)} />
        <Field label="Closes" value={formatDate(ipo.close_date)} />
        <Field label="Listing" value={formatDate(ipo.listing_date)} />
        <Field label="Price band" value={ipo.price_band} />
        <Field label="Issue size" value={ipo.issue_size} />
        <Field label="Revenue" value={ipo.revenue} />
        <Field label="Net profit" value={ipo.net_profit} />
      </dl>

      <Link to="/ipo/$id" params={{ id: ipo.id }} className="mt-5 inline-flex items-center gap-1.5 self-start text-sm font-bold text-primary hover:underline">
        View Full IPO <ArrowUpRight className="size-4" />
      </Link>
    </article>
  );
}
