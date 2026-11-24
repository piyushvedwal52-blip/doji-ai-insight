import { z } from "zod";

export const ownerKeySchema = z.string().min(16).max(64).regex(/^[a-zA-Z0-9-]+$/);
export const BRAIN_LIST_LIMIT = 2000;

export function downloadBrainBackup(memories: unknown[]) {
  const blob = new Blob([JSON.stringify({ version: 1, exported_at: new Date().toISOString(), memories }, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `doji-brain-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}