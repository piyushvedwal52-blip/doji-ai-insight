import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const { getProviderKeyStatus } = await import("@/lib/provider-router.server");
        return new Response(JSON.stringify({ ok: true, keys: getProviderKeyStatus() }), {
          headers: { "content-type": "application/json", "cache-control": "no-store" },
        });
      },
    },
  },
});
