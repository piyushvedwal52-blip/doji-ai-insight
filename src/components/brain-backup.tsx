import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, Copy, Download, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { checkBrainBackupKey, exportBrainBackup } from "@/lib/brain.functions";
import { downloadBrainBackup, ownerKeySchema } from "@/lib/brain-preservation";

export function BrainBackup({ owner, revision }: { owner: string | null; revision: number }) {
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
    if (!open || !owner) return;
    let cancelled = false;
    setBackup(null);
    setBackupError(false);
    void exportBackup({ data: { owner } }).then((result) => {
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
      const counts = await check({ data: { owner: parsed.data } });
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
        <p className="text-xs font-bold text-muted-foreground">Your owner key</p>
        <div className="mt-2 flex items-center gap-2">
          <code className="min-w-0 break-all text-sm text-foreground">{owner ?? "Loading…"}</code>
          <Button variant="outline" size="icon" title="Copy owner key" aria-label="Copy owner key" disabled={!owner} onClick={async () => {
            if (!owner) return;
            try { await navigator.clipboard.writeText(owner); toast.success("Key copied"); }
            catch { toast.error("Could not copy key. Select and copy it manually."); }
          }}><Copy /></Button>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Anyone with this key can read and change your Brain. Keep it private.</p>
      </div>
      <div className="flex max-w-lg flex-col gap-2 sm:flex-row">
        <input type="password" autoComplete="off" aria-label="Restore from key" placeholder="Restore from key" value={key} disabled={checking} onChange={(e) => { setKey(e.target.value); setError(""); setPreview(null); }} className="min-w-0 flex-1 rounded-md border border-border bg-background p-2.5 text-sm text-foreground" />
        <Button variant="outline" onClick={checkKey} disabled={checking || !key.trim()}><RotateCcw /> {checking ? "Checking…" : "Restore from key"}</Button>
      </div>
      {error && <p role="alert" className="text-sm text-foreground">{error}</p>}
      <Button variant="outline" disabled={!backup} onClick={() => { if (backup) downloadBrainBackup(backup); }}><Download /> {backupError ? "Backup unavailable" : backup ? "Download backup" : "Preparing backup…"}</Button>
      {backupError && <Button variant="ghost" onClick={() => { setOpen(false); }}>Close and retry</Button>}
    </div>}
    {preview && <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4" role="dialog" aria-modal="true" aria-labelledby="restore-key-title">
      <div className="w-full max-w-sm rounded-lg border border-border bg-background p-6 shadow-card">
        <h2 id="restore-key-title" className="text-lg font-extrabold text-foreground">Restore this Brain?</h2>
        <p className="mt-3 text-sm text-muted-foreground">{preview.memories} memories (including Trash) · {preview.researchSessions} research sessions</p>
        <p className="mt-2 text-sm text-muted-foreground">This switches to the saved Brain. Your current Brain stays stored under its own key.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setPreview(null)}>Cancel</Button>
          <Button onClick={() => {
            try { localStorage.setItem("doji-research-owner", preview.key); window.location.reload(); }
            catch { toast.error("Could not save the key on this device."); }
          }}>Confirm restore</Button>
        </div>
      </div>
    </div>}
  </section>;
}