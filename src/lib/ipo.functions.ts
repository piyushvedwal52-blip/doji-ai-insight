import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Active IPOs from the database. Triggers the provider at most once a day. */
export const listIpos = createServerFn({ method: "GET" }).handler(async () => {
  const store = await import("./ipo-store.server");
  const { syncIpos } = await import("./ipo-sync.server");

  let providerConfigured = true;
  if (!(await store.syncAttemptedToday())) {
    const result = await syncIpos();
    if (result.reason === "missing-key") providerConfigured = false;
  } else {
    const { isIpoProviderConfigured } = await import("./ipo-provider.server");
    providerConfigured = isIpoProviderConfigured();
  }

  return { ipos: await store.listIpos(), providerConfigured };
});

/** One IPO by row id, for the full details page. */
export const getIpo = createServerFn({ method: "GET" })
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { getIpoById } = await import("./ipo-store.server");
    return { ipo: await getIpoById(data.id) };
  });

/** Manual delete. The IPO stays removed on later syncs. */
export const deleteIpo = createServerFn({ method: "POST" })
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { deleteIpoById } = await import("./ipo-store.server");
    return { ok: await deleteIpoById(data.id) };
  });

/**
 * IPO context for DOJI's main AI chat. Reads ONLY the saved database — never
 * calls the provider per question.
 */
export const getIpoChatContext = createServerFn({ method: "GET" }).handler(async () => {
  const { listIpos: list } = await import("./ipo-store.server");
  const ipos = await list();
  return {
    ipos: ipos.map((ipo) => ({
      company: ipo.company_name,
      type: ipo.ipo_type,
      exchange: ipo.exchange,
      status: ipo.status,
      open_date: ipo.open_date,
      close_date: ipo.close_date,
      listing_date: ipo.listing_date,
      price_band: ipo.price_band,
      issue_size: ipo.issue_size,
      sector: ipo.sector,
      official_url: ipo.official_url,
    })),
  };
});
