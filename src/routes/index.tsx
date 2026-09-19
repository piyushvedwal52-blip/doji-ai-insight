import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

import brainImage from "@/assets/doji-brain.jpg";
import dailyImage from "@/assets/doji-daily-brief.jpg";
import globeImage from "@/assets/doji-globe.jpg";
import marketImage from "@/assets/doji-market.jpg";
import mountainsImage from "@/assets/doji-mountains.jpg";
import researchImage from "@/assets/doji-research.jpg";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Home — DOJI AI Intelligence" },
      { name: "description", content: "Your AI-powered hub for real-time news, market insights, deep research, and long-term knowledge." },
      { property: "og:title", content: "Home — DOJI AI Intelligence" },
      { property: "og:description", content: "Understand the world, find opportunities, and make smarter decisions with DOJI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const features = [
  {
    tag: "Live Updates",
    image: dailyImage,
    title: "Daily Brief",
    description: "Get verified and important news from around the world. Real, reliable and up to date.",
    meta: "Global · India · AI · Tech",
    to: "/daily-brief" as const,
  },
  {
    tag: "Market Focus",
    image: marketImage,
    title: "Market Intelligence",
    description: "Track IPOs and get market insights with real-time data and verified information.",
    meta: "Upcoming · Open · Closed",
    to: "/market-intelligence" as const,
  },
  {
    tag: "Web + Internal",
    image: researchImage,
    title: "Deep Research",
    description: "Go deeper with AI-powered research. Explore internal data and the web for detailed insights.",
    meta: "Web · Internal · Insights",
    to: "/deep-research" as const,
  },
  {
    tag: "Long-Term Memory",
    image: brainImage,
    title: "Brain",
    description: "Your knowledge store. Save important information, strategies and preferences.",
    meta: "Info · Strategies · Preferences",
    to: "/brain" as const,
  },
];

function Index() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const hour = now.getHours();
  const greeting =
    hour >= 5 && hour < 12
      ? "Good Morning"
      : hour >= 12 && hour < 17
        ? "Good Afternoon"
        : hour >= 17 && hour < 21
          ? "Good Evening"
          : "Good Night";
  const clock = now.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  return (
    <div className="mx-auto max-w-[1540px] space-y-5 p-4 sm:p-6 lg:p-8">
      <section className="relative isolate min-h-[440px] overflow-hidden rounded-xl border border-border bg-accent px-6 py-9 shadow-card sm:px-10 lg:flex lg:min-h-[290px] lg:items-center lg:px-12 lg:py-10">
        <time
          dateTime={now.toISOString()}
          suppressHydrationWarning
          className="absolute right-6 top-9 z-10 font-display text-sm font-bold text-primary sm:right-10 lg:right-12 lg:top-10"
        >
          {clock}
        </time>
        <div className="relative z-10 max-w-2xl lg:w-[58%]">
          <p className="text-[11px] font-extrabold uppercase text-primary">DOJI — AI Intelligence App</p>
          <h1 suppressHydrationWarning className="mt-4 font-display text-4xl font-extrabold leading-tight text-foreground sm:text-5xl">
            {greeting}, <span className="text-primary">Piyush</span>
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
            Your AI-powered hub for real-time news, market insights, deep research and long-term knowledge.
          </p>
        </div>
        <img
          src={globeImage}
          alt="Glowing blue intelligence globe"
          width={1536}
          height={768}
          className="absolute inset-x-0 bottom-0 h-[58%] w-full object-cover object-right lg:inset-y-0 lg:left-auto lg:h-full lg:w-[62%]"
        />
        <div className="absolute bottom-5 right-5 z-10 max-w-52 rounded-lg border border-background/80 bg-background/85 px-4 py-3 shadow-card backdrop-blur-md sm:bottom-8 sm:right-8">
          <div className="mb-2 flex size-6 items-center justify-center rounded bg-primary text-primary-foreground">
            <Sparkles className="size-3.5" />
          </div>
          <p className="text-xs font-extrabold leading-5 text-foreground">Better Information. Smarter Decisions.</p>
        </div>
      </section>

      <section aria-label="DOJI intelligence tools" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {features.map((feature) => (
          <article
            key={feature.title}
            className="group flex min-h-[390px] flex-col rounded-xl border border-border bg-card p-4 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-blue"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="rounded bg-accent px-2.5 py-1.5 text-[10px] font-extrabold uppercase text-primary">
                {feature.tag}
              </span>
              <Link
                to={feature.to}
                aria-label={`Open ${feature.title}`}
                className="flex size-9 items-center justify-center rounded-full border border-border bg-background text-primary transition group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground"
              >
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
            <div className="mx-auto mt-1 size-40 overflow-hidden rounded-lg bg-background">
              <img
                src={feature.image}
                alt={`${feature.title} 3D illustration`}
                loading="lazy"
                width={816}
                height={816}
                className="size-full object-cover"
              />
            </div>
            <h2 className="mt-3 font-display text-xl font-extrabold text-foreground">{feature.title}</h2>
            <p className="mt-2 text-[13px] leading-6 text-muted-foreground">{feature.description}</p>
            <p className="mt-auto border-t border-border pt-4 text-[11px] font-bold text-primary">{feature.meta}</p>
          </article>
        ))}
      </section>

      <section className="relative isolate min-h-44 overflow-hidden rounded-xl border border-border bg-accent px-6 py-9 sm:px-10">
        <div className="relative z-10 max-w-2xl">
          <div className="flex size-8 items-center justify-center rounded bg-primary text-primary-foreground shadow-blue">
            <Sparkles className="size-4" />
          </div>
          <h2 className="mt-4 font-display text-2xl font-extrabold text-foreground sm:text-3xl">Smarter Information. Better Decisions.</h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
            DOJI helps you understand the world, find opportunities and build a better future.
          </p>
        </div>
        <img
          src={mountainsImage}
          alt="Soft blue mountain landscape"
          loading="lazy"
          width={1536}
          height={768}
          className="absolute inset-y-0 right-0 h-full w-full object-cover object-right opacity-80 mix-blend-multiply sm:w-[58%]"
        />
      </section>
    </div>
  );
}
