// Daily IPO sync: provider -> validate/normalize -> create/update -> expiry.
// A provider failure never deletes or blanks saved data.

import {
  fetchActiveIpos,
  isIpoProviderConfigured,
  IPO_PROVIDER_KEY_NAME,
} from "./ipo-provider.server";
import {
  markSyncAttempt,
  refreshStoredStatuses,
  removeExpiredIpos,
  syncAttemptedToday,
  upsertIpos,
} from "./ipo-store.server";

export type SyncResult = {
  ok: boolean;
  reason?: "missing-key" | "provider-unavailable" | "already-synced";
  created?: number;
  updated?: number;
  expired?: number;
};

/** Runs the sync once. `force` bypasses the once-per-day guard (cron/manual). */
export async function syncIpos(options: { force?: boolean } = {}): Promise<SyncResult> {
  // Expiry and date-derived status are enforced on every run, independent of the provider.
  const expired = await removeExpiredIpos();
  const restatused = await refreshStoredStatuses();
  if (restatused) console.log(`[ipo-sync] corrected ${restatused} stale statuses`);

  if (!isIpoProviderConfigured()) {
    console.error(`[ipo-sync] ${IPO_PROVIDER_KEY_NAME} is not configured`);
    return { ok: false, reason: "missing-key", expired };
  }

  if (!options.force && (await syncAttemptedToday())) {
    return { ok: true, reason: "already-synced", expired };
  }

  try {
    const ipos = await fetchActiveIpos();
    const { created, updated } = await upsertIpos(ipos);
    await markSyncAttempt(true);
    console.log(`[ipo-sync] created ${created}, updated ${updated}, expired ${expired}`);
    return { ok: true, created, updated, expired };
  } catch (error) {
    // Keep the last good saved data untouched.
    console.error("[ipo-sync] provider unavailable", error instanceof Error ? error.message : error);
    await markSyncAttempt(false);
    return { ok: false, reason: "provider-unavailable", expired };
  }
}
