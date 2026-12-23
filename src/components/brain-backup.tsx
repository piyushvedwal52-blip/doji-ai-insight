import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, Copy, Download, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { checkBrainBackupKey, claimBrainBackupKey, exportBrainBackup } from "@/lib/brain.functions";
import { useQueryClient } from "@tanstack/react-query";
import { downloadBrainBackup, ownerKeySchema } from "@/lib/brain-preservation";

export function BrainBackup({ revision, onImported }: { revision: number; onImported: () => Promise<void> }) {
  const [owner, setOwner] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const claim = useServerFn(claimBrainBackupKey);
  const queryClient = useQueryClient();
  useEffect(() => { try { setOwner(localStorage.getItem("doji-research-owner")); } catch { /* Optional legacy key. */ } }, []);
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ key: string; memories: number; researchSessions: number } | null>(null);
  const [backup, setBackup] = useState<unknown[] | null>(null);
  const [backupError, setBackupError] = useState(false);
  const check = useServerFn(checkBrainBackupKey);
  const exportBackup = useServerFn(exportBrainBackup);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setBackup(null);
    setBackupError(false);
    void exportBackup({ data: {} }).then((result) => {
      if (!cancelled) setBackup(result.memories);
    }).catch(() => { if (!cancelled) setBackupError(true); });
    return () => { cancelled = true; };
  }, [open, owner, revision, exportBackup]);

  async function checkKey() {
    const parsed = ownerKeySchema.safeParse(key.trim());
    if (!parsed.success) { setError("Enter a valid owner key (16–64 letters, numbers or hyphens)."); return; }
    setChecking(true);
    setError("");
    try {
      const counts = await check({ data: { key: parsed.data } });
      setPreview({ key: parsed.data, ...counts });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not check this key. Try again.");
    } finally { setChecking(false); }
  }

  return <section className="mt-8 border-t border-border pt-4">
    <Button variant="ghost" className="px-0 font-bold text-foreground" onClick={() => setOpen(!open)} aria-expanded={open}>
      <ChevronDown className={open ? "rotate-180" : ""} /> Backup & Restore
    </Button>
    {open && <div className="mt-3 space-y-4">
      <div>
        <p className="text-xs font-bold text-muted-foreground">Your existing backup key</p>
        <div className="mt-2 flex items-center gap-2">
          <code className="min-w-0 break-all text-sm text-foreground">{owner ?? "No legacy key on this device. Your account keeps your data available."}</code>
          <Button variant="outline" size="icon" title="Copy owner key" aria-label="Copy owner key" disabled={!owner} onClick={async () => {
            if (!owner) return;
            try { await navigator.clipboard.writeText(owner); toast.success("Key copied"); }
            catch { toast.error("Could not copy key. Select and copy it manually."); }
          }}><Copy /></Button>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Keep this key private: anyone with it can import unclaimed data. Account-owned data requires sign-in.</p>
      </div>
      <div className="flex max-w-lg flex-col gap-2 sm:flex-row">
        <input type="password" autoComplete="off" aria-label="Import data from a backup key" placeholder="Import data from a backup key" value={key} disabled={checking} onChange={(e) => { setKey(e.target.value); setError(""); setPreview(null); }} className="min-w-0 flex-1 rounded-md border border-border bg-background p-2.5 text-sm text-foreground" />
        <Button variant="outline" onClick={checkKey} disabled={checking || !key.trim()}><RotateCcw /> {checking ? "Checking…" : "Import data from a backup key"}</Button>
      </div>
      {error && <p role="alert" className="text-sm text-foreground">{error}</p>}
      <Button variant="outline" disabled={!backup} onClick={() => { if (backup) downloadBrainBackup(backup); }}><Download /> {backupError ? "Backup unavailable" : backup ? "Download backup" : "Preparing backup…"}</Button>
      {backupError && <Button variant="ghost" onClick={() => { setOpen(false); }}>Close and retry</Button>}
    </div>}
    {preview && <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4" role="dialog" aria-modal="true" aria-labelledby="restore-key-title">
      <div className="w-full max-w-sm rounded-lg border border-border bg-background p-6 shadow-card">
        <h2 id="restore-key-title" className="text-lg font-extrabold text-foreground">Import into your account?</h2>
        <p className="mt-3 text-sm text-muted-foreground">{preview.memories} memories (including Trash) · {preview.researchSessions} research sessions</p>
        <p className="mt-2 text-sm text-muted-foreground">Only unclaimed data is added. Your current Brain and original backup keys stay unchanged.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" disabled={importing} onClick={() => setPreview(null)}>Cancel</Button>
          <Button disabled={importing} onClick={async () => {
            setImporting(true);
            try {
              const result = await claim({ data: { key: preview.key } });
              setPreview(null);
              setKey("");
              await queryClient.invalidateQueries({ queryKey: ["brain-news-saved"] });
              await onImported();
              toast.success(`Imported ${result.memories} memories and ${result.researchSessions} sessions`);
            } catch { toast.error("Could not import this backup key. Please try again."); }
            finally { setImporting(false); }
          }}>{importing ? "Importing…" : "Confirm import"}</Button>
        </div>
      </div>
    </div>}
  </section>;
}