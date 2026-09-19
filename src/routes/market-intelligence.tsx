import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/placeholder-page";

export const Route = createFileRoute("/market-intelligence")({
  head: () => ({ meta: [
    { title: "Market Intelligence — DOJI" }, { name: "description", content: "IPO tracking and verified market insights from DOJI." },
    { property: "og:title", content: "Market Intelligence — DOJI" }, { property: "og:description", content: "Track IPOs and market intelligence with DOJI." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <PlaceholderPage title="Market Intelligence" />,
});