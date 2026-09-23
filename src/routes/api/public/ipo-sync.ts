import { createFileRoute } from "@tanstack/react-router";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/** Daily scheduled IPO refresh + expiry cleanup. Cron-authenticated. */
export const Route = createFileRoute("/api/public/ipo-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const unauthorized = await authenticateCronRequest(request);
        if (unauthorized) return unauthorized;

        const { syncIpos } = await import("@/lib/ipo-sync.server");
        const result = await syncIpos({ force: true });
        return Response.json(result, { headers: { "cache-control": "no-store" } });
      },
    },
  },
});
