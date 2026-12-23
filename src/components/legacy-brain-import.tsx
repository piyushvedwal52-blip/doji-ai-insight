import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { checkBrainBackupKey, claimBrainBackupKey } from "@/lib/brain.functions";
import { ownerKeySchema } from "@/lib/brain-preservation";

export function LegacyBrainImport({ onImported }: { onImported: () => Promise<void> }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const check = useServerFn(checkBrainBackupKey);
  const claim = useServerFn(claimBrainBackupKey);
  const [preview, setPreview] = useState<{ key: string; memories: number; researchSessions: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const marker = user ? `doji-import-reviewed:${user.id}` : "";
  useEffect(() => {
    if (!user) return;
    let active = true;
    setPreview(null);
    try {
      if (localStorage.getItem(marker)) return;
      const parsed = ownerKeySchema.safeParse(localStorage.getItem("doji-research-owner"));
      if (!parsed.success) return;
      void check({ data: { key: parsed.data } }).then((counts) => {
        if (active && counts.memories + counts.researchSessions > 0) setPreview({ key: parsed.data, ...counts });
      }).catch(() => undefined);
    } catch { /* Storage is optional; manual key import remains available. */ }
    return () => { active = false; };
  }, [user, marker, check]);

  if (!preview) return null;
  return <section className="mb-5 rounded-lg border border-border bg-background p-4 shadow-card">
    <p className="text-sm font-bold text-foreground">Import your existing Brain and research ({preview.memories} memories, {preview.researchSessions} sessions)</p>
    <p className="mt-2 text-sm text-muted-foreground">Only unclaimed data is added to your account. Existing memories, Trash and research stay intact.</p>
    <div className="mt-3 flex gap-2">
      <Button disabled={busy} onClick={async () => {
        setBusy(true);
        try {
          const result = await claim({ data: { key: preview.key } });
          try { localStorage.setItem(marker, "imported"); } catch { /* Counts prevent repeat claims. */ }
          setPreview(null);
          await queryClient.invalidateQueries({ queryKey: ["brain-news-saved"] });
          await onImported();
          toast.success(`Imported ${result.memories} memories and ${result.researchSessions} sessions`);
        } catch { toast.error("Could not import your data. Please try again."); }
        finally { setBusy(false); }
      }}>{busy ? "Importing…" : "Confirm import"}</Button>
      <Button variant="outline" disabled={busy} onClick={() => {
        try { localStorage.setItem(marker, "dismissed"); } catch { /* Manual import remains available. */ }
        setPreview(null);
      }}>Not now</Button>
    </div>
  </section>;
}