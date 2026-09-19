import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/placeholder-page";

export const Route = createFileRoute("/brain")({
  head: () => ({ meta: [
    { title: "Brain — DOJI" }, { name: "description", content: "Your long-term knowledge store for information, strategies, and preferences." },
    { property: "og:title", content: "Brain — DOJI" }, { property: "og:description", content: "Build your long-term knowledge store with DOJI." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <PlaceholderPage title="Brain" />,
});