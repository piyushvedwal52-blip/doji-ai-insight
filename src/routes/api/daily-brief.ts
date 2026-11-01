import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const BodySchema = z.object({
  categories: z.array(z.string().min(1)).min(1).max(20),
});

export const Route = createFileRoute("/api/daily-brief")({
  server: {
    handlers: {
      // Today's saved brief — no Tavily or AI calls.
      GET: async () => {
        try {
          const { briefDate, loadSavedBrief } = await import("@/lib/daily-brief-store.server");
          const date = briefDate();
          const results = await loadSavedBrief(date);
          return Response.json({ date, results }, { headers: { "cache-control": "no-store" } });
        } catch (error) {
          console.error("[api/daily-brief GET]", error);
          return Response.json({ error: "Service temporarily unavailable. Please try again." }, { status: 503 });
        }
      },
      POST: async ({ request }) => {
        const { buildDailyBrief, BRIEF_CATEGORIES } = await import("@/lib/daily-brief-live.server");
        const { briefDate, saveBriefCategory } = await import("@/lib/daily-brief-store.server");
        type BriefCategory = (typeof BRIEF_CATEGORIES)[number];

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "Invalid request." }, { status: 400 });
        }

        // Translation-only request: AI only, no Tavily.
        const translate = z.object({ translate: z.string().min(1).max(60) }).safeParse(body);
        if (translate.success) {
          try {
            const { translateSavedCategory } = await import("@/lib/daily-brief-store.server");
            const result = await translateSavedCategory(briefDate(), translate.data.translate);
            return Response.json({ result }, { headers: { "cache-control": "no-store" } });
          } catch (error) {
            console.error("[api/daily-brief translate]", error);
            return Response.json({ error: "Service temporarily unavailable. Please try again." }, { status: 503 });
          }
        }

        const parsed = BodySchema.safeParse(body);
        if (!parsed.success) {
          return Response.json({ error: "Invalid request." }, { status: 400 });
        }

        const requested = parsed.data.categories.filter((value): value is BriefCategory =>
          (BRIEF_CATEGORIES as readonly string[]).includes(value),
        );
        if (requested.length === 0) {
          return Response.json({ error: "Invalid request." }, { status: 400 });
        }

        try {
          const results = await buildDailyBrief(requested);
          const date = briefDate();
          for (const result of results) {
            await saveBriefCategory(date, result);
          }
          return Response.json(
            { generatedAt: new Date().toISOString(), results },
            { headers: { "cache-control": "no-store" } },
          );
        } catch (error) {
          console.error("[api/daily-brief]", error);
          return Response.json({ error: "Service temporarily unavailable. Please try again." }, { status: 503 });
        }
      },
    },
  },
});
