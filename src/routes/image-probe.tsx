import { createFileRoute } from "@tanstack/react-router";
import { SafeRemoteImage } from "@/components/safe-remote-image";

export const Route = createFileRoute("/image-probe")({
  component: Probe,
  head: () => ({ meta: [{ title: "Image Probe" }] }),
});

const CASES = [
  {
    id: "good",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Cat03.jpg/640px-Cat03.jpg",
  },
  { id: "broken", src: "https://upload.wikimedia.org/wikipedia/commons/definitely-missing-404.jpg" },
  { id: "slow", src: "https://example.com/very-slow-image.jpg" },
];

function Probe() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, padding: 16 }}>
      {CASES.map((c) => (
        <div key={c.id} data-probe={c.id} style={{ minHeight: 80, border: "1px solid #DCEBFA" }}>
          <SafeRemoteImage src={c.src} alt={c.id} className="h-16 w-16 object-cover" />
        </div>
      ))}
    </div>
  );
}
