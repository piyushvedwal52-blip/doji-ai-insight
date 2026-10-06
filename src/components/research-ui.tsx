import { ArrowRight, Clock, EllipsisVertical, FileText, Pin, Search, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { SafeRemoteImage } from "@/components/safe-remote-image";

export type ResearchResult = {
  overview: string;
  key_findings: string[];
  analysis: { topic: string; summary: string; detail: string }[];
};

export type ResearchMessage = {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  sources_used: string[];
  result?: ResearchResult;
  website_mode?: boolean;
  web_sources?: { title: string; url: string; domain: string; image_url?: string }[];
};

export type FailoverStep = { label: string; status: "Success" | "Failed" };
export type ResearchFailover = { tavily: FailoverStep[]; ai: FailoverStep[] };

export function FailoverPanel({ title, steps }: { title: string; steps: FailoverStep[] }) {
  const allFailed = steps.length > 0 && steps.every((s) => s.status === "Failed");
  return (
    <details className="rounded-lg border border-border bg-background p-4 shadow-card">
      <summary className="cursor-pointer text-sm font-extrabold text-foreground">Behind the scenes: {title}</summary>
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
        {steps.length === 0 && <span className="text-muted-foreground">Not used for this research.</span>}
        {steps.map((step, i) => (
          <span key={i} className="inline-flex items-center gap-1.5">
            {i > 0 && <ArrowRight className="size-3 text-muted-foreground" />}
            <span className="font-bold text-foreground">{step.label}</span>
            <span className={cn("rounded-full border px-2 py-0.5 font-bold", step.status === "Success" ? "border-primary bg-accent text-primary" : "border-border bg-surface text-muted-foreground")}>{step.status}</span>
          </span>
        ))}
        {allFailed && <span className="w-full font-bold text-muted-foreground">Both failed</span>}
      </div>
    </details>
  );
}

export function SourcesCard({ sources }: { sources: { title: string; url: string; domain: string; image_url?: string }[] }) {
  return (
    <section className="rounded-lg border border-border bg-background p-5 shadow-card">
      <h3 className="font-display text-lg font-extrabold text-foreground">Sources</h3>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {sources.map((s) => (
          <div key={s.url} className="flex gap-3 rounded-md border border-border bg-surface p-3">
            {s.image_url ? (
              <SafeRemoteImage src={s.image_url} alt="" className="size-12 shrink-0 rounded-md object-cover" />
            ) : null}
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-extrabold uppercase text-primary-foreground">{s.domain.charAt(0)}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-primary">{s.domain}</p>
              <p className="line-clamp-2 text-sm font-semibold text-foreground">{s.title}</p>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs font-bold text-primary hover:underline">Open ↗</a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function SaveToBrainDialog({ busy, onCancel, onSave }: { busy: boolean; onCancel: () => void; onSave: (note: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-lg border border-border bg-background p-6 shadow-card">
        <h2 className="text-lg font-extrabold text-foreground">Save to Brain</h2>
        <p className="mt-1 text-sm text-muted-foreground">Save important findings to your long-term memory.</p>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="Adds a note (optional)..." className="mt-4 h-24 w-full rounded-md border border-border bg-surface p-3 text-sm text-foreground outline-none placeholder:text-muted-foreground" />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={onCancel} className="rounded-md border border-border px-4 py-2 text-sm font-bold text-foreground hover:bg-accent">Cancel</button>
          <button type="button" disabled={busy} onClick={() => onSave(note.trim())} className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60">{busy ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </div>
  );
}

export type ResearchSession = {
  id: string;
  title: string;
  pinned: boolean;
  messages: ResearchMessage[];
  created_at: string;
  updated_at: string;
};

export type ResearchSummary = Pick<ResearchSession, "id" | "title" | "pinned" | "created_at" | "updated_at">;

const SOURCE_LABELS: Record<string, string> = {
  daily_brief: "Daily Brief",
  ipo: "Market Intelligence",
  brain: "Brain",
  past_research: "Past Research",
};

export function formatShortDate(value: string) {
  return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function ResearchInput({
  value,
  onChange,
  onSubmit,
  busy,
  placeholder,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  busy: boolean;
  placeholder: string;
  autoFocus?: boolean;
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy && value.trim().length >= 2) onSubmit();
      }}
      className="flex w-full flex-col gap-2 rounded-lg border border-border bg-background p-2 shadow-card sm:flex-row sm:items-center"
    >
      <input
        autoFocus={autoFocus}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={2000}
        className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground"
      />
      <button
        type="submit"
        disabled={busy || value.trim().length < 2}
        className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-60"
      >
        {busy ? "Researching…" : "Research"} <ArrowRight className="size-4" />
      </button>
    </form>
  );
}

export function EmptyState(props: Omit<Parameters<typeof ResearchInput>[0], "placeholder">) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-border bg-surface px-5 py-14 text-center shadow-card sm:px-10">
      <div className="flex size-16 items-center justify-center rounded-full bg-accent text-primary shadow-card">
        <Search className="size-7" />
      </div>
      <h2 className="mt-5 font-display text-2xl font-extrabold text-foreground">What do you want to research?</h2>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        Ask a question, explore a company, understand a market, or investigate a topic.
      </p>
      <div className="mt-7 w-full max-w-2xl">
        <ResearchInput {...props} placeholder="e.g. AI Agent market in India, Tesla's future plans, best investment opportunities..." />
      </div>
    </div>
  );
}

export function ResultView({ message }: { message: ResearchMessage }) {
  const result = message.result;
  if (!result) return null;
  return (
    <div className="space-y-5">
      {message.website_mode && message.web_sources?.find((source) => source.image_url)?.image_url ? (
        <SafeRemoteImage
          src={message.web_sources.find((source) => source.image_url)?.image_url}
          alt=""
          className="aspect-[16/6] w-full rounded-lg border border-border object-cover shadow-card"
        />
      ) : null}
      <section className="rounded-lg border border-border bg-background p-5 shadow-card">
        <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-foreground">
          <FileText className="size-5 text-primary" /> Research Overview
        </h3>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{result.overview}</p>
        {message.sources_used.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {message.sources_used.map((source) => (
              <span key={source} className="rounded-full border border-border bg-accent px-2.5 py-0.5 text-xs font-bold text-primary">
                {SOURCE_LABELS[source] ?? source}
              </span>
            ))}
          </div>
        )}
      </section>

      {result.key_findings.length > 0 && (
        <section className="rounded-lg border border-border bg-background p-5 shadow-card">
          <h3 className="font-display text-lg font-extrabold text-foreground">Key Findings</h3>
          <ol className="mt-3 space-y-3">
            {result.key_findings.map((finding, index) => (
              <li key={index} className="flex gap-3 text-sm leading-6 text-foreground">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-extrabold text-primary">
                  {index + 1}
                </span>
                {finding}
              </li>
            ))}
          </ol>
        </section>
      )}

      {result.analysis.length > 0 && (
        <section className="rounded-lg border border-border bg-background p-5 shadow-card">
          <h3 className="font-display text-lg font-extrabold text-foreground">Detailed Analysis</h3>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {result.analysis.map((item, index) => (
              <AnalysisCard key={index} item={item} />
            ))}
          </div>
        </section>
      )}

      {message.website_mode && (message.web_sources?.length ?? 0) > 0 && <SourcesCard sources={message.web_sources!} />}
    </div>
  );
}

function AnalysisCard({ item }: { item: ResearchResult["analysis"][number] }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="rounded-md border border-border bg-surface p-4">
      <h4 className="text-[15px] font-extrabold text-foreground">{item.topic}</h4>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.summary}</p>
      {open && item.detail && <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.detail}</p>}
      {item.detail && (
        <button type="button" onClick={() => setOpen((v) => !v)} className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
          {open ? "Show less" : "Read more"} <ArrowRight className="size-4" />
        </button>
      )}
    </article>
  );
}

export function HistoryPanel({
  sessions,
  activeId,
  onOpen,
  onDelete,
  onTogglePin,
}: {
  sessions: ResearchSummary[] | null;
  activeId?: string | undefined;
  onOpen: (id: string) => void;
  onDelete: (session: ResearchSummary) => void;
  onTogglePin: (session: ResearchSummary) => void;
}) {
  const [tab, setTab] = useState<"Pinned" | "Recent">("Recent");
  const items = (sessions ?? []).filter((s) => (tab === "Pinned" ? s.pinned : true));
  return (
    <div className="rounded-lg border border-border bg-background p-4 shadow-card">
      <h2 className="font-display text-lg font-extrabold text-foreground">Research History</h2>
      <div className="mt-3 flex gap-1.5">
        {(["Pinned", "Recent"] as const).map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setTab(name)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-sm font-bold",
              tab === name ? "bg-accent text-primary" : "text-muted-foreground hover:text-primary",
            )}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="mt-3 space-y-1">
        {sessions === null &&
          [0, 1, 2].map((key) => <div key={key} className="h-12 animate-pulse rounded-md bg-accent" />)}
        {sessions && items.length === 0 && (
          <p className="py-4 text-sm text-muted-foreground">{tab === "Pinned" ? "No pinned research yet." : "No research yet."}</p>
        )}
        {items.map((session) => (
          <HistoryRow
            key={session.id}
            session={session}
            active={session.id === activeId}
            showMenu={tab === "Recent"}
            onOpen={() => onOpen(session.id)}
            onDelete={() => onDelete(session)}
            onTogglePin={() => onTogglePin(session)}
          />
        ))}
      </div>
    </div>
  );
}

function HistoryRow({
  session,
  active,
  showMenu,
  onOpen,
  onDelete,
  onTogglePin,
}: {
  session: ResearchSummary;
  active: boolean;
  showMenu: boolean;
  onOpen: () => void;
  onDelete: () => void;
  onTogglePin: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  return (
    <div className={cn("group flex items-center gap-2 rounded-md px-2 py-2", active ? "bg-accent" : "hover:bg-surface")}>
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
          {session.pinned ? <Pin className="size-4" /> : <Clock className="size-4" />}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-foreground">{session.title}</span>
          <span className="block text-xs text-muted-foreground">{formatShortDate(session.updated_at)}</span>
        </span>
      </button>
      {showMenu && (
        <div ref={ref} className="relative">
          <button type="button" aria-label="Research options" onClick={() => setMenuOpen((v) => !v)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-primary">
            <EllipsisVertical className="size-4" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-8 z-10 w-36 rounded-md border border-border bg-background p-1 shadow-card">
              <button type="button" onClick={() => { setMenuOpen(false); onTogglePin(); }} className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-sm font-semibold text-foreground hover:bg-accent">
                <Pin className="size-4 text-primary" /> {session.pinned ? "Unpin" : "Pin"}
              </button>
              <button type="button" onClick={() => { setMenuOpen(false); onDelete(); }} className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-sm font-semibold text-foreground hover:bg-accent">
                <Trash2 className="size-4 text-primary" /> Delete
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ConfirmDialog({ busy, onCancel, onConfirm, title = "Delete this research?" }: { busy: boolean; onCancel: () => void; onConfirm: () => void; title?: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4" role="dialog" aria-modal="true" aria-labelledby="delete-research-title">
      <div className="w-full max-w-sm rounded-lg border border-border bg-background p-6 shadow-card">
        <h2 id="delete-research-title" className="text-lg font-extrabold text-foreground">{title}</h2>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={onCancel} className="rounded-md border border-border px-4 py-2 text-sm font-bold text-foreground hover:bg-accent">Cancel</button>
          <button type="button" disabled={busy} onClick={onConfirm} className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60">{busy ? "Deleting…" : "Delete"}</button>
        </div>
      </div>
    </div>
  );
}

export function ResearchSkeleton() {
  return (
    <div className="space-y-5">
      <p className="text-sm font-bold text-primary">Researching across DOJI…</p>
      {[0, 1, 2].map((key) => (
        <div key={key} className="rounded-lg border border-border bg-background p-5 shadow-card">
          <div className="h-5 w-40 animate-pulse rounded bg-accent" />
          <div className="mt-4 h-4 w-full animate-pulse rounded bg-accent" />
          <div className="mt-2 h-4 w-5/6 animate-pulse rounded bg-accent" />
        </div>
      ))}
    </div>
  );
}
