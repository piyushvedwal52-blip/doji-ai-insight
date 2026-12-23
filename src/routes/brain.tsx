import { useAuth } from "@/lib/auth";
import { SignInRequired } from "@/components/sign-in-required";
import { LegacyBrainImport } from "@/components/legacy-brain-import";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Brain, Check, Pencil, Pin, Plus, Sparkles, Trash2, X, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { ConfirmDialog, formatShortDate } from "@/components/research-ui";
import { addMemory, deleteBrainMemory, listBrain, updateBrainMemory, restoreBrainMemory, deleteBrainMemoryForever, dismissBrainSuggestion } from "@/lib/brain.functions";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BrainBackup } from "@/components/brain-backup";

export const Route = createFileRoute("/brain")({
  head: () => ({ meta: [
    { title: "Brain — DOJI" }, { name: "description", content: "Your long-term knowledge store for information, strategies, and preferences." },
    { property: "og:title", content: "Brain — DOJI" }, { property: "og:description", content: "Build your long-term knowledge store with DOJI." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: BrainPage,
});

const CATEGORIES = ["Goals", "Projects", "Preferences", "Interests", "Business Ideas", "Investments"] as const;
type Category = (typeof CATEGORIES)[number];
type Memory = {
  id: string; content: string; category: Category; status: "confirmed" | "suggested";
  source: "manual" | "deep_research" | "daily_brief"; pinned: boolean; created_at: string; deleted_at: string | null;
};

function BrainPage() {
  const { user } = useAuth();
  if (!user) return <SignInRequired title="Sign in to your Brain" description="Sign in to save and access your memories on every device." redirect="/brain" />;
  return <BrainContent key={user.id} />;
}

function BrainContent() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const accountId = user?.id;
  const [memories, setMemories] = useState<Memory[] | null>(null);
  const [filter, setFilter] = useState<Category | "All">("All");
  const [form, setForm] = useState<{ id?: string; content: string; category: Category } | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Memory | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [trash, setTrash] = useState<Memory[]>([]);
  const [view, setView] = useState<"memories" | "trash">("memories");
  const [loadError, setLoadError] = useState(false);
  const [revision, setRevision] = useState(0);

  const list = useServerFn(listBrain);
  const add = useServerFn(addMemory);
  const update = useServerFn(updateBrainMemory);
  const remove = useServerFn(deleteBrainMemory);
  const restore = useServerFn(restoreBrainMemory);
  const removeForever = useServerFn(deleteBrainMemoryForever);
  const dismissSuggestion = useServerFn(dismissBrainSuggestion);

  const refresh = useCallback(async () => {
    if (!accountId) return;
    try {
      const r = await list({ data: {} });
      const t = await list({ data: { trash: true } });
      setMemories(r.memories as Memory[]);
      setTrash(t.memories as Memory[]);
      setLoadError(false);
      setRevision((n) => n + 1);
    } catch { setLoadError(true); }
  }, [accountId, list]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function submitForm() {
    if (!accountId || !form || !form.content.trim()) return;
    setSaving(true);
    try {
      const result = form.id ? await update({ data: { id: form.id, content: form.content.trim(), category: form.category } })
        : await add({ data: { content: form.content.trim(), category: form.category } });
      if (!result.ok) throw new Error("Could not save memory.");
      setForm(null);
      await refresh();
    } catch { toast.error("Could not save memory. Please try again."); } finally {
      setSaving(false);
    }
  }

  async function act(memory: Memory, patch: { pinned?: boolean; accept?: boolean }) {
    if (!accountId) return;
    try {
      const result = await update({ data: { id: memory.id, ...patch } });
      if (!result.ok) throw new Error("Update failed");
      await refresh();
    } catch { toast.error("Could not update memory."); }
  }

  async function dismiss(memory: Memory) {
    if (!accountId) return;
    try {
      const result = await dismissSuggestion({ data: { id: memory.id } });
      if (!result.ok) throw new Error("Dismiss failed");
      await refresh();
    } catch { toast.error("Could not dismiss suggestion."); }
  }

  async function restoreItem(memory: Memory) {
    if (!accountId) return;
    try {
      const result = await restore({ data: { id: memory.id } });
      if (!result.ok) throw new Error("Restore failed");
      await queryClient.invalidateQueries({ queryKey: ["brain-news-saved"] });
      await refresh();
      toast.success("Memory restored");
    } catch { toast.error("Could not restore memory."); }
  }

  async function confirmDelete() {
    if (!accountId || !pendingDelete) return;
    setDeleting(true);
    try {
      const memory = pendingDelete;
      const result = memory.deleted_at ? await removeForever({ data: { id: memory.id } }) : await remove({ data: { id: memory.id } });
      if (!result.ok) throw new Error("Delete failed");
      await queryClient.invalidateQueries({ queryKey: ["brain-news-saved"] });
      await refresh();
      if (memory.deleted_at) toast.success("Memory deleted forever");
      else toast.success("Moved to Trash", { action: { label: "Undo", onClick: () => { void restoreItem(memory); } } });
    } catch { toast.error("Could not delete memory."); } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  }

  const suggested = memories?.filter((m) => m.status === "suggested") ?? [];
  const confirmed = (memories?.filter((m) => m.status === "confirmed") ?? []).filter((m) => filter === "All" || m.category === filter);

  if (!user) return <SignInRequired title="Sign in to your Brain" description="Sign in to save and access your memories on every device." redirect="/brain" />;

  return (
    <div className="mx-auto max-w-[1100px] p-4 sm:p-6 lg:p-8">
      <LegacyBrainImport onImported={refresh} />
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 font-display text-3xl font-extrabold text-foreground">
            <Brain className="size-7 text-primary" /> Brain
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Your long-term memory of goals, ideas and preferences.</p>
        </div>
        <Button type="button" onClick={() => setForm({ content: "", category: "Goals" })} className="inline-flex items-center gap-1.5 self-start rounded-md bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground">
          <Plus className="size-4" /> Add Memory
        </Button>
      </header>

      <div className="mt-5 flex gap-2">
        <Button size="sm" variant={view === "memories" ? "default" : "outline"} onClick={() => setView("memories")}>Memories</Button>
        <Button size="sm" variant={view === "trash" ? "default" : "outline"} onClick={() => setView("trash")}><Trash2 /> Trash{trash.length ? ` (${trash.length})` : ""}</Button>
      </div>
      {loadError && <div role="alert" className="mt-4 flex items-center gap-3 text-sm text-muted-foreground">Could not load Brain.<Button size="sm" variant="outline" onClick={() => { void refresh(); }}>Retry</Button></div>}

      {view === "memories" && suggested.length > 0 && (
        <section className="mt-7 rounded-lg border border-primary/40 bg-accent p-4 shadow-card">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-foreground"><Sparkles className="size-4 text-primary" /> Suggested</h2>
          <p className="mt-1 text-xs text-muted-foreground">Found in your Deep Research. Not used until you accept.</p>
          <ul className="mt-3 space-y-2">
            {suggested.map((m) => (
              <li key={m.id} className="rounded-md border border-border bg-background p-3">
                <p className="text-sm text-foreground">{m.content}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Meta memory={m} />
                  <div className="ml-auto flex gap-2">
                    <button type="button" onClick={() => dismiss(m)} className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs font-bold text-foreground hover:bg-accent"><X className="size-3.5" /> Dismiss</button>
                    <button type="button" onClick={() => act(m, { accept: true })} className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground"><Check className="size-3.5" /> Accept</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {view === "memories" && <section className="mt-7">
        <h2 className="text-sm font-extrabold text-foreground">Confirmed</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {(["All", ...CATEGORIES] as const).map((c) => (
            <button key={c} type="button" onClick={() => setFilter(c)} className={cn("rounded-full border px-3.5 py-1.5 text-xs font-bold", filter === c ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:bg-accent")}>
              {c}
            </button>
          ))}
        </div>

        {memories === null ? (
          <div className="mt-4 space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-md bg-accent" />)}</div>
        ) : confirmed.length === 0 ? (
          <p className="mt-4 rounded-md border border-border bg-surface px-4 py-6 text-center text-sm text-muted-foreground">No memories here yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {confirmed.map((m) => (
              <li key={m.id} className="flex gap-3 rounded-md border border-border bg-background p-3 shadow-card">
                <Brain className="mt-0.5 size-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-line text-sm text-foreground">{m.content}</p>
                  <div className="mt-2"><Meta memory={m} /></div>
                </div>
                <div className="flex shrink-0 items-start gap-1">
                  <Icon label={m.pinned ? "Unpin" : "Pin"} active={m.pinned} onClick={() => act(m, { pinned: !m.pinned })}><Pin className="size-4" /></Icon>
                  <Icon label="Edit" onClick={() => setForm({ id: m.id, content: m.content, category: m.category })}><Pencil className="size-4" /></Icon>
                  <Icon label="Delete" onClick={() => setPendingDelete(m)}><Trash2 className="size-4" /></Icon>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>}

      {view === "trash" && <section className="mt-7">
        <h2 className="text-sm font-extrabold text-foreground">Trash</h2>
        {trash.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">Trash is empty.</p> : <ul className="mt-4 space-y-2">
          {trash.map((m) => <li key={m.id} className="flex flex-col gap-3 rounded-md border border-border bg-background p-3 shadow-card sm:flex-row">
            <div className="min-w-0 flex-1"><p className="whitespace-pre-line break-words text-sm text-foreground">{m.content}</p><div className="mt-2"><Meta memory={m} /></div></div>
            <div className="flex shrink-0 gap-2">
              <Button size="sm" variant="outline" onClick={() => { void restoreItem(m); }}><RotateCcw /> Restore</Button>
              <Button size="sm" variant="outline" onClick={() => setPendingDelete(m)}><Trash2 /> Delete forever</Button>
            </div>
          </li>)}
        </ul>}
      </section>}
      <BrainBackup revision={revision} onImported={refresh} />

      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-lg border border-border bg-background p-6 shadow-card">
            <h2 className="text-lg font-extrabold text-foreground">{form.id ? "Edit Memory" : "Add Memory"}</h2>
            <textarea autoFocus value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} rows={4} maxLength={2000} placeholder="What should DOJI remember?" className="mt-4 w-full rounded-md border border-border bg-background p-3 text-sm text-foreground outline-none focus:border-primary" />
            <select aria-label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Category })} className="mt-3 w-full rounded-md border border-border bg-background p-2.5 text-sm text-foreground">
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" disabled={saving} onClick={() => setForm(null)} className="rounded-md border border-border px-4 py-2 text-sm font-bold text-foreground hover:bg-accent">Cancel</button>
              <button type="button" disabled={saving || !form.content.trim()} onClick={submitForm} className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60">{saving ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}
      {pendingDelete && <ConfirmDialog title={pendingDelete.deleted_at ? "Delete forever? This cannot be undone" : "Delete this memory?"} busy={deleting} onCancel={() => setPendingDelete(null)} onConfirm={confirmDelete} />}
    </div>
  );
}

function Meta({ memory }: { memory: Memory }) {
  return (
    <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span className="rounded-full bg-accent px-2 py-0.5 font-bold text-primary">{memory.category}</span>
      <span>{memory.source === "manual" ? "Manual" : memory.source === "daily_brief" ? "Daily Brief" : "Deep Research"}</span>
      <span>· {formatShortDate(memory.created_at)}</span>
    </span>
  );
}

function Icon({ label, onClick, active, children }: { label: string; onClick: () => void; active?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} className={cn("rounded-md border border-border p-2 hover:bg-accent hover:text-primary", active ? "bg-accent text-primary" : "bg-background text-muted-foreground")}>
      {children}
    </button>
  );
}
