import { useAuth } from "@/lib/auth";
import { SignInRequired } from "@/components/sign-in-required";
import { LegacyBrainImport } from "@/components/legacy-brain-import";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Globe, History, Info, MessageSquarePlus, Pencil, Pin, Plus, Search, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";

import {
  ConfirmDialog,
  EmptyState,
  FailoverPanel,
  SaveToBrainDialog,
  type ResearchFailover,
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
  saveToBrain,
} from "@/lib/research.functions";
import { finishResearchSession } from "@/lib/brain.functions";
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

function DeepResearch() {
  const { user } = useAuth();
  if (!user) return <SignInRequired title="Sign in to Deep Research" description="Sign in to access your research and history on every device." redirect="/deep-research" />;
  return <DeepResearchContent key={user.id} />;
}

function DeepResearchContent() {
  const { user } = useAuth();
  const accountId = user?.id;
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
  const [websiteMode, setWebsiteMode] = useState(false);
  const [showModes, setShowModes] = useState(false);
  const [failover, setFailover] = useState<ResearchFailover | null>(null);
  const [brainOpen, setBrainOpen] = useState(false);
  const [brainBusy, setBrainBusy] = useState(false);
  const [brainSaved, setBrainSaved] = useState(false);
  const saveBrain = useServerFn(saveToBrain);
  const historyRef = useRef<HTMLDivElement>(null);
  const finish = useServerFn(finishResearchSession);

  // A session counts as finished when the user leaves it (new research,
  // another session, or another page). One Brain analysis per finished session.
  useEffect(() => {
    if (!accountId || !sessionId) return;
    const left = sessionId;
    return () => {
      void finish({ data: { id: left } }).catch(() => undefined);
    };
  }, [accountId, sessionId, finish]);

  const refreshList = useCallback(async () => {
    if (!accountId) return;
    const result = await fetchList({ data: {} }).catch(() => ({ sessions: [] }));
    setSessions(result.sessions);
  }, [accountId, fetchList]);

  useEffect(() => {
    void refreshList();
  }, [refreshList]);

  useEffect(() => {
    if (!accountId) return;
    setError(null);
    setFollowUp(false);
    setBrainSaved(false);
    if (!sessionId) {
      setSession(null);
      return;
    }
    if (session?.id === sessionId) return;
    let active = true;
    setLoadingSession(true);
    fetchOne({ data: { id: sessionId } })
      .then((result) => active && setSession(result.session as ResearchSession | null))
      .catch(() => active && setError("This research could not be loaded."))
      .finally(() => active && setLoadingSession(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, sessionId, fetchOne]);

  function openSession(id?: string) {
    setHistoryOpen(false);
    setQuestion("");
    void navigate({ search: id ? { session: id } : {} });
  }

  async function submit() {
    if (!accountId) return;
    setBusy(true);
    setError(null);
    try {
      const result = await run({ data: { id: session?.id, question: question.trim(), websiteMode } });
      setFailover(websiteMode && result.failover ? (result.failover as ResearchFailover) : null);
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
    if (!accountId) return;
    await pin({ data: { id: target.id, pinned: !target.pinned } });
    if (session?.id === target.id) setSession({ ...session, pinned: !target.pinned });
    void refreshList();
  }

  async function renameCurrent() {
    if (!accountId || !session) return;
    const title = window.prompt("Rename research", session.title)?.trim();
    if (!title || title === session.title) return;
    const result = await rename({ data: { id: session.id, title: title.slice(0, 120) } });
    if (result.ok) {
      setSession({ ...session, title: title.slice(0, 120) });
      void refreshList();
    }
  }

  async function confirmDelete() {
    if (!accountId || !pendingDelete) return;
    setDeleting(true);
    try {
      await remove({ data: { id: pendingDelete.id } });
      if (session?.id === pendingDelete.id) openSession();
      void refreshList();
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  }

  async function confirmBrain(note: string) {
    if (!accountId || !session) return;
    setBrainBusy(true);
    try {
      const r = await saveBrain({ data: { id: session.id, ...(note ? { note } : {}) } });
      if (r.ok) setBrainSaved(true);
      else setError("Could not save to Brain. Please try again.");
    } catch {
      setError("Could not save to Brain. Please try again.");
    } finally {
      setBrainBusy(false);
      setBrainOpen(false);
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

  if (!user) return <SignInRequired title="Sign in to Deep Research" description="Sign in to access your research and history on every device." redirect="/deep-research" />;

  return (
    <div className="mx-auto max-w-[1380px] p-4 sm:p-6 lg:p-8">
      <LegacyBrainImport onImported={refreshList} />
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 font-display text-3xl font-extrabold text-foreground">
            <Search className="size-7 text-primary" /> Deep Research
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Research, analyze and understand information deeply.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={websiteMode} onClick={() => setWebsiteMode((v) => !v)} className={cn("inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-sm font-bold", websiteMode ? "border-primary bg-accent text-primary" : "border-border bg-background text-muted-foreground")}>
            <Globe className="size-4" /> Website Mode: {websiteMode ? "ON" : "OFF"}
          </button>
          <button type="button" aria-label="About Website Mode" onClick={() => setShowModes((v) => !v)} className="rounded-full border border-border p-2.5 text-primary hover:bg-accent"><Info className="size-4" /></button>
          <button type="button" onClick={() => openSession()} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground">
            <Plus className="size-4" /> New Research
          </button>
          <button type="button" onClick={showHistory} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-4 py-2.5 text-sm font-bold text-foreground hover:bg-accent">
            <History className="size-4 text-primary" /> Research History
          </button>
        </div>
      </header>

      {showModes && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-background p-4 shadow-card">
            <p className="text-sm font-extrabold text-foreground">Website Mode OFF (Internal DOJI Data Only)</p>
            <p className="mt-1 text-sm text-muted-foreground">Uses internal DOJI data (Brain, Daily Brief, Market Intelligence). No external web search. No Tavily API.</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
            <p className="text-sm font-extrabold text-foreground">Website Mode ON (Web Research Enabled)</p>
            <p className="mt-1 text-sm text-muted-foreground">Uses Tavily API for web search. Searches external web information + internal DOJI data.</p>
          </div>
        </div>
      )}

      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(260px,1fr)]">
        <div className="min-w-0 space-y-5">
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

          {session && assistantTurns.length > 0 && !busy && (
            <button type="button" disabled={brainSaved} onClick={() => setBrainOpen(true)} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-primary bg-accent px-4 py-3 text-sm font-bold text-primary disabled:opacity-70">
              <Plus className="size-4" /> {brainSaved ? "Saved to Brain" : "Save Important Finding to Brain"}
            </button>
          )}
        </div>

        <aside ref={historyRef} className="space-y-4">
          <div className="hidden lg:block">{history}</div>
          {failover && (
            <>
              <FailoverPanel title="Tavily Failover" steps={failover.tavily} />
              <FailoverPanel title="AI Failover" steps={failover.ai} />
            </>
          )}
        </aside>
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

      {brainOpen && <SaveToBrainDialog busy={brainBusy} onCancel={() => setBrainOpen(false)} onSave={confirmBrain} />}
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
