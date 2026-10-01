import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, History, Info, MessageSquarePlus, Pencil, Pin, Plus, Search, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";

import {
  ConfirmDialog,
  EmptyState,
  HistoryPanel,
  ResearchInput,
  ResearchSkeleton,
  ResultView,
  type ResearchSession,
  type ResearchSummary,
} from "@/components/research-ui";
import {
  deleteResearch,
  getResearch,
  listResearch,
  pinResearch,
  renameResearch,
  runResearch,
} from "@/lib/research.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/deep-research")({
  validateSearch: z.object({ session: z.string().uuid().optional() }),
  head: () => ({ meta: [
    { title: "Deep Research — DOJI" }, { name: "description", content: "AI-powered internal and web research with DOJI." },
    { property: "og:title", content: "Deep Research — DOJI" }, { property: "og:description", content: "Explore detailed web and internal insights with DOJI." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: DeepResearch,
});

const OWNER_STORAGE = "doji-research-owner";

function useOwnerKey() {
  const [owner, setOwner] = useState<string | null>(null);
  useEffect(() => {
    let key = localStorage.getItem(OWNER_STORAGE);
    if (!key) {
      key = crypto.randomUUID();
      localStorage.setItem(OWNER_STORAGE, key);
    }
    setOwner(key);
  }, []);
  return owner;
}

function DeepResearch() {
  const owner = useOwnerKey();
  const { session: sessionId } = Route.useSearch();
  const navigate = useNavigate({ from: "/deep-research" });

  const fetchList = useServerFn(listResearch);
  const fetchOne = useServerFn(getResearch);
  const run = useServerFn(runResearch);
  const rename = useServerFn(renameResearch);
  const pin = useServerFn(pinResearch);
  const remove = useServerFn(deleteResearch);

  const [sessions, setSessions] = useState<ResearchSummary[] | null>(null);
  const [session, setSession] = useState<ResearchSession | null>(null);
  const [loadingSession, setLoadingSession] = useState(false);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followUp, setFollowUp] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ResearchSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyRef = useRef<HTMLDivElement>(null);

  const refreshList = useCallback(async () => {
    if (!owner) return;
    const result = await fetchList({ data: { owner } }).catch(() => ({ sessions: [] }));
    setSessions(result.sessions);
  }, [owner, fetchList]);

  useEffect(() => {
    void refreshList();
  }, [refreshList]);

  useEffect(() => {
    if (!owner) return;
    setError(null);
    setFollowUp(false);
    if (!sessionId) {
      setSession(null);
      return;
    }
    if (session?.id === sessionId) return;
    let active = true;
    setLoadingSession(true);
    fetchOne({ data: { owner, id: sessionId } })
      .then((result) => active && setSession(result.session as ResearchSession | null))
      .catch(() => active && setError("This research could not be loaded."))
      .finally(() => active && setLoadingSession(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, sessionId, fetchOne]);

  function openSession(id?: string) {
    setHistoryOpen(false);
    setQuestion("");
    void navigate({ search: id ? { session: id } : {} });
  }

  async function submit() {
    if (!owner) return;
    setBusy(true);
    setError(null);
    try {
      const result = await run({ data: { owner, id: session?.id, question: question.trim() } });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSession(result.session as ResearchSession);
      setQuestion("");
      setFollowUp(false);
      void refreshList();
      if (result.session.id !== sessionId) void navigate({ search: { session: result.session.id } });
    } catch {
      setError("Service temporarily unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function togglePin(target: ResearchSummary) {
    if (!owner) return;
    await pin({ data: { owner, id: target.id, pinned: !target.pinned } });
    if (session?.id === target.id) setSession({ ...session, pinned: !target.pinned });
    void refreshList();
  }

  async function renameCurrent() {
    if (!owner || !session) return;
    const title = window.prompt("Rename research", session.title)?.trim();
    if (!title || title === session.title) return;
    const result = await rename({ data: { owner, id: session.id, title: title.slice(0, 120) } });
    if (result.ok) {
      setSession({ ...session, title: title.slice(0, 120) });
      void refreshList();
    }
  }

  async function confirmDelete() {
    if (!owner || !pendingDelete) return;
    setDeleting(true);
    try {
      await remove({ data: { owner, id: pendingDelete.id } });
      if (session?.id === pendingDelete.id) openSession();
      void refreshList();
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  }

  function showHistory() {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      historyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      setHistoryOpen(true);
    }
  }

  const assistantTurns = session?.messages.filter((m) => m.role === "assistant" && m.result) ?? [];
  const showEmpty = !sessionId && !busy;

  const history = (
    <HistoryPanel
      sessions={sessions}
      activeId={session?.id}
      onOpen={(id) => openSession(id)}
      onDelete={setPendingDelete}
      onTogglePin={togglePin}
    />
  );

  return (
    <div className="mx-auto max-w-[1380px] p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 font-display text-3xl font-extrabold text-foreground">
            <Search className="size-7 text-primary" /> Deep Research
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Research, analyze and understand information deeply.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => openSession()} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground">
            <Plus className="size-4" /> New Research
          </button>
          <button type="button" onClick={showHistory} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-4 py-2.5 text-sm font-bold text-foreground hover:bg-accent">
            <History className="size-4 text-primary" /> Research History
          </button>
        </div>
      </header>

      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(260px,1fr)]">
        <main className="min-w-0 space-y-5">
          {error && (
            <p className="flex items-center gap-2 rounded-md border border-border bg-surface px-4 py-3 text-sm text-muted-foreground">
              <Info className="size-4 shrink-0 text-primary" /> {error}
            </p>
          )}

          {showEmpty && (
            <EmptyState value={question} onChange={setQuestion} onSubmit={submit} busy={busy} />
          )}

          {sessionId && session && (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" aria-label="Back" onClick={() => openSession()} className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-primary">
                <ArrowLeft className="size-5" />
              </button>
              <h2 className="min-w-0 flex-1 font-display text-xl font-extrabold text-foreground">{session.title}</h2>
              <div className="flex gap-1">
                <IconAction label={session.pinned ? "Unpin" : "Pin"} active={session.pinned} onClick={() => togglePin(session)}><Pin className="size-4" /></IconAction>
                <IconAction label="Rename" onClick={renameCurrent}><Pencil className="size-4" /></IconAction>
                <IconAction label="Continue Research" onClick={() => setFollowUp(true)}><MessageSquarePlus className="size-4" /></IconAction>
                <IconAction label="Delete" onClick={() => setPendingDelete(session)}><Trash2 className="size-4" /></IconAction>
              </div>
            </div>
          )}

          {sessionId && loadingSession && !session && <ResearchSkeleton />}

          {session &&
            assistantTurns.map((message, index) => {
              const asked = session.messages[session.messages.indexOf(message) - 1];
              return (
                <div key={message.timestamp + index} className="space-y-3">
                  {asked?.role === "user" && (
                    <p className="rounded-md border border-border bg-accent px-4 py-2.5 text-sm font-semibold text-foreground">{asked.content}</p>
                  )}
                  <ResultView message={message} />
                </div>
              );
            })}

          {busy && <ResearchSkeleton />}

          {session && (followUp || busy) && (
            <ResearchInput
              autoFocus
              value={question}
              onChange={setQuestion}
              onSubmit={submit}
              busy={busy}
              placeholder="Ask a follow-up question..."
            />
          )}
        </main>

        <aside ref={historyRef} className="hidden lg:block">{history}</aside>
      </div>

      {historyOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-foreground/30 lg:hidden" onClick={() => setHistoryOpen(false)}>
          <div className="h-full w-[88%] max-w-sm overflow-y-auto bg-background p-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end">
              <button type="button" aria-label="Close history" onClick={() => setHistoryOpen(false)} className="rounded-md p-2 text-muted-foreground hover:bg-accent">
                <X className="size-5" />
              </button>
            </div>
            {history}
          </div>
        </div>
      )}

      {pendingDelete && <ConfirmDialog busy={deleting} onCancel={() => setPendingDelete(null)} onConfirm={confirmDelete} />}
    </div>
  );
}

function IconAction({ label, onClick, active, children }: { label: string; onClick: () => void; active?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={cn("rounded-md border border-border p-2 hover:bg-accent hover:text-primary", active ? "bg-accent text-primary" : "bg-background text-muted-foreground")}
    >
      {children}
    </button>
  );
}
