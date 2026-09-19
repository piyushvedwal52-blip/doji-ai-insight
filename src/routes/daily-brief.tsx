import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/placeholder-page";

export const Route = createFileRoute("/daily-brief")({
  head: () => ({ meta: [
    { title: "Daily Brief — DOJI" }, { name: "description", content: "Verified global, India, AI, and technology news from DOJI." },
    { property: "og:title", content: "Daily Brief — DOJI" }, { property: "og:description", content: "Verified and important news, powered by DOJI intelligence." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <PlaceholderPage title="Daily Brief" />,
});