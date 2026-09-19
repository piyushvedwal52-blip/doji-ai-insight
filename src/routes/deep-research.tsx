import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/placeholder-page";

export const Route = createFileRoute("/deep-research")({
  head: () => ({ meta: [
    { title: "Deep Research — DOJI" }, { name: "description", content: "AI-powered internal and web research with DOJI." },
    { property: "og:title", content: "Deep Research — DOJI" }, { property: "og:description", content: "Explore detailed web and internal insights with DOJI." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <PlaceholderPage title="Deep Research" />,
});