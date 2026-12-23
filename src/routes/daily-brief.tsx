import { useAuth } from "@/lib/auth";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Brain, CheckCircle2, ChevronDown, Ellipsis, Languages } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { GoogleGIcon, SafeRemoteImage } from "@/components/safe-remote-image";
import { cn } from "@/lib/utils";
import { listSavedNews, saveBriefToBrain } from "@/lib/brain.functions";

type DailyBriefItem = {
  id: string;
  category: string;
  headline_english: string;
  headline_hindi: string;
  headline_hinglish: string;
  summary_english: string;
  summary_hindi: string;
  summary_hinglish: string;
  source_name: string;
  source_url: string;
  published_at: string;
  image_url?: string;
  needs_translation?: boolean;
};

type CategoryResult = {
  category: string;
  status: "ok" | "empty" | "failed";
  message?: string;
  items: DailyBriefItem[];
};

const categories = [
  "All",
  "Global",
  "India",
  "AI",
  "Technology",
  "Startup",
  "Business",
  "Government Policies",
  "Economic News",
  "Other",
  "Trading & Investing",
  "Defence & Weapons",
  "Environment & Climate",
  "India Laws & Government",
  "World Affairs & Geopolitics",
  "Science & Discoveries",
] as const;

const languages = ["Hindi", "English", "Hinglish"] as const;
type Language = (typeof languages)[number];

export const Route = createFileRoute("/daily-brief")({
  validateSearch: (search: Record<string, unknown>): { save?: string } => typeof search["save"] === "string" && /^https?:\/\//i.test(search["save"]) ? { save: search["save"] } : {},
  errorComponent: () => <BriefMessage title="Daily Brief unavailable" detail="Verified news could not be loaded. Please try again shortly." />,
  notFoundComponent: () => <BriefMessage title="Daily Brief not found" detail="This page is not available." />,
  head: () => ({ meta: [
    { title: "Daily Brief — DOJI" }, { name: "description", content: "Verified global, India, AI, and technology news from DOJI." },
    { property: "og:title", content: "Daily Brief — DOJI" }, { property: "og:description", content: "Verified and important news, powered by DOJI intelligence." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: DailyBrief,
});

function BriefMessage({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="mx-auto max-w-[1380px] p-4 sm:p-6 lg:p-8">
      <div className="rounded-lg border border-border bg-surface p-8">
        <h1 className="text-2xl font-extrabold text-foreground">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

function localized(item: DailyBriefItem, language: Language) {
  if (language === "Hindi")
    return { headline: item.headline_hindi || item.headline_english, summary: item.summary_hindi || item.summary_english };
  if (language === "Hinglish")
    return { headline: item.headline_hinglish || item.headline_english, summary: item.summary_hinglish || item.summary_english };
  return { headline: item.headline_english, summary: item.summary_english };
}

function relativeTime(value: string) {
  const elapsed = Date.now() - new Date(value).getTime();
  const minutes = Math.max(1, Math.floor(elapsed / 60_000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function dateLabel(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

function LanguageMenu({ language, onChange }: { language: Language; onChange: (language: Language) => void }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div ref={menuRef} className="relative shrink-0">
      <Button variant="outline" size="icon" aria-label="Daily Brief options" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <Ellipsis className="size-5" />
      </Button>
      {open ? (
        <div className="absolute right-0 top-12 z-40 w-44 rounded-lg border border-border bg-popover p-2 shadow-card">
          <div className="flex items-center gap-2 px-2 py-2 text-xs font-extrabold text-foreground">
            <Languages className="size-4 text-primary" /> Language
          </div>
          <div className="space-y-1" role="radiogroup" aria-label="Brief language">
            {languages.map((option) => (
              <Button
                key={option}
                type="button"
                variant="ghost"
                role="radio"
                aria-checked={language === option}
                onClick={() => {
                  onChange(option);
                  setOpen(false);
                }}
                className={cn("h-9 w-full justify-between px-2.5 text-sm", language === option && "bg-accent text-primary")}
              >
                {option}
                {language === option ? <CheckCircle2 className="size-4" /> : null}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function NewsCard({ item, language, saved, saving, onSave }: {
  item: DailyBriefItem; language: Language; saved: boolean; saving: boolean; onSave: () => void;
}) {
  const copy = localized(item, language);
  const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(copy.headline)}&udm=50`;
  return (
    <article data-story-url={item.source_url} className="flex min-h-56 flex-col rounded-lg border border-border bg-card p-5 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-blue sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full bg-accent px-3 py-1 text-[11px] font-extrabold text-primary">{item.category} News</span>
        <span className="flex items-center gap-1.5 text-xs font-bold text-primary"><CheckCircle2 className="size-4" />Verified</span>
      </div>
      <SafeRemoteImage src={item.image_url} alt="" className="mt-4 aspect-[16/7] w-full rounded-md object-cover" />
      <h3 className="mt-5 text-lg font-extrabold leading-7 text-foreground sm:text-xl">{copy.headline}</h3>
      <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted-foreground">{copy.summary}</p>
      <div className="mt-auto flex items-center gap-2 border-t border-border pt-4 text-xs font-semibold text-muted-foreground">
        <span className="truncate">{item.source_name}</span><span aria-hidden="true">·</span><time dateTime={item.published_at}>{relativeTime(item.published_at)}</time>
        <a href={googleUrl} target="_blank" rel="noopener noreferrer" aria-label="Research this on Google" className="ml-auto shrink-0 rounded-full p-1 hover:bg-accent">
          <GoogleGIcon className="size-4" />
        </a>
        <Button type="button" variant="ghost" size="icon" aria-label="Save to Brain" title="Save to Brain"
          aria-pressed={saved} disabled={saving} onClick={onSave}
          className={cn("size-6 shrink-0 rounded-full p-1", saved ? "text-primary" : "text-muted-foreground")}>
          <Brain className={cn("size-4", saved && "fill-primary")} />
        </Button>
      </div>
    </article>
  );
}

const REQUEST_TIMEOUT_MS = 90_000;
const ALL_CATEGORIES = categories.filter((option) => option !== "All");
const FAILED_MESSAGE = "Could not load this category right now.";

/** One category at a time — never a burst. */
async function requestCategory(target: string): Promise<CategoryResult> {
  const response = await fetch("/api/daily-brief", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ categories: [target] }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error("request failed");
  const payload = (await response.json()) as { results?: CategoryResult[] };
  const first = payload.results?.[0];
  if (!first) throw new Error("request failed");
  return first;
}

/** Translation-only request for one saved category. AI only, never Tavily. */
async function requestTranslation(target: string): Promise<CategoryResult | null> {
  const response = await fetch("/api/daily-brief", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ translate: target }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) return null;
  const payload = (await response.json()) as { result?: CategoryResult | null };
  return payload.result ?? null;
}

/** Today's saved brief from the database. No provider calls. */
async function requestSaved(): Promise<CategoryResult[]> {
  const response = await fetch("/api/daily-brief", {
    method: "GET",
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error("request failed");
  const payload = (await response.json()) as { results?: CategoryResult[] };
  return payload.results ?? [];
}

function DailyBrief() {
  const [results, setResults] = useState<CategoryResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [failedRequest, setFailedRequest] = useState(false);
  const [retrying, setRetrying] = useState<string[]>([]);
  const [category, setCategory] = useState<(typeof categories)[number]>("All");
  const [language, setLanguage] = useState<Language>("English");
  const { user } = useAuth();
  const accountId = user?.id;
  const { save: pendingStory } = Route.useSearch();
  const navigate = useNavigate();
  const returnedStory = useRef<string | null>(null);
  const [savingUrls, setSavingUrls] = useState(new Set<string>());
  const savingRef = useRef(new Set<string>());
  const queryClient = useQueryClient();
  const listSaved = useServerFn(listSavedNews);
  const saveNews = useServerFn(saveBriefToBrain);
  const storyUrls = useMemo(() => [...new Set(results.flatMap((result) => result.items.map((item) => item.source_url)))].sort(), [results]);
  const savedQueryKey = ["brain-news-saved", accountId, storyUrls];
  const { data: savedUrls = [] } = useQuery({
    queryKey: savedQueryKey,
    queryFn: async () => {
      if (!accountId) return [];
      return (await listSaved({ data: { urls: storyUrls } })).urls;
    },
    enabled: Boolean(accountId) && storyUrls.length > 0,
    staleTime: 0,
    retry: false,
  });

  async function saveStory(item: DailyBriefItem) {
    if (savedUrls.includes(item.source_url) || savingRef.current.has(item.source_url)) return;
    if (!accountId) { await navigate({ to: "/auth", search: { redirect: "/daily-brief", save: item.source_url } }); return; }
    savingRef.current.add(item.source_url);
    setSavingUrls(new Set(savingRef.current));
    try {
      const copy = localized(item, language);
      const result = await saveNews({ data: {
        sourceUrl: item.source_url, sourceName: item.source_name, newsCategory: item.category,
        headline: copy.headline, summary: copy.summary,
      } });
      if (!result.ok) throw new Error("save failed");
      queryClient.setQueriesData<string[]>({ queryKey: ["brain-news-saved", accountId] },
        (previous) => [...new Set([...(previous ?? []), item.source_url])]);
      toast.success("Saved to Brain");
    } catch {
      toast.error("Couldn't save. Try again.");
    } finally {
      savingRef.current.delete(item.source_url);
      setSavingUrls(new Set(savingRef.current));
    }
  }

  useEffect(() => {
    const saved = window.localStorage.getItem("doji-brief-language");
    if (languages.includes(saved as Language)) setLanguage(saved as Language);
  }, []);

  useEffect(() => {
    if (!pendingStory || returnedStory.current === pendingStory) return;
    const story = results.flatMap((entry) => entry.items).find((item) => item.source_url === pendingStory);
    if (!story) return;
    returnedStory.current = pendingStory;
    setCategory(story.category as (typeof categories)[number]);
  }, [pendingStory, results]);

  useEffect(() => {
    if (!pendingStory || !returnedStory.current) return;
    const card = [...document.querySelectorAll<HTMLElement>("[data-story-url]")].find((element) => element.dataset["storyUrl"] === pendingStory);
    card?.scrollIntoView({ block: "center" });
  }, [pendingStory, category, results]);

  const loadAll = useRef<() => void>(() => {});
  const attempted = useRef(new Set<string>());
  const resultsRef = useRef<CategoryResult[]>([]);
  resultsRef.current = results;
  const categoryRef = useRef<string>("All");

  // Each category is attempted once per visit; English stays visible until it finishes.
  const translateOne = async (target: string) => {
    if (attempted.current.has(target)) return;
    attempted.current.add(target);
    try {
      const translated = await requestTranslation(target);
      if (translated && translated.status === "ok") {
        setResults((previous) => {
          const next = previous.map((entry) => (entry.category === translated.category ? translated : entry));
          resultsRef.current = next;
          return next;
        });
      }
    } catch {
      // Keep showing English text silently.
    }
  };

  // Visible categories first, then the rest with a concurrency of 3.
  const translatePending = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    const flagged = resultsRef.current.filter(
      (entry) =>
        entry.status === "ok" &&
        !attempted.current.has(entry.category) &&
        entry.items.some((item) => item.needs_translation),
    );
    if (flagged.length === 0) return;
    const active = categoryRef.current;
    const priority: string[] =
      active !== "All"
        ? [active]
        : [
            ...new Set(
              flagged
                .flatMap((entry) => entry.items.map((item) => ({ category: entry.category, at: item.published_at })))
                .sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime())
                .slice(0, 6)
                .map((entry) => entry.category),
            ),
          ];
    const queue = [
      ...priority.filter((name) => flagged.some((entry) => entry.category === name)),
      ...flagged.map((entry) => entry.category).filter((name) => !priority.includes(name)),
    ];
    const worker = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) await translateOne(next);
    };
    await Promise.all([worker(), worker(), worker()]);
  };

  const merge = (result: CategoryResult) =>
    setResults((previous) => {
      const index = previous.findIndex((entry) => entry.category === result.category);
      if (index === -1) return [...previous, result];
      const next = [...previous];
      next[index] = result;
      return next;
    });

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setFailedRequest(false);

      let saved: CategoryResult[] = [];
      try {
        saved = await requestSaved();
      } catch {
        saved = [];
      }
      if (!active) return;
      setResults(saved);
      resultsRef.current = saved;
      const savedLanguage = window.localStorage.getItem("doji-brief-language");
      if (savedLanguage === "Hindi" || savedLanguage === "Hinglish") void translatePending();

      // Only categories missing (or previously failed) today hit the providers.
      const missing = ALL_CATEGORIES.filter(
        (option) => !saved.some((entry) => entry.category === option && entry.status !== "failed"),
      );

      let succeeded = saved.length > 0;
      for (const target of missing) {
        if (!active) return;
        try {
          const result = await requestCategory(target);
          if (!active) return;
          succeeded = true;
          merge(result);
          // Pre-translate right after save, without waiting for a language switch.
          if (result.status === "ok" && result.items.some((item) => item.needs_translation)) {
            void translateOne(result.category);
          }
        } catch {
          if (!active) return;
          merge({ category: target, status: "failed", message: FAILED_MESSAGE, items: [] });
        }
      }

      if (!active) return;
      if (!succeeded && missing.length > 0) {
        setResults([]);
        setFailedRequest(true);
      }
      setLoading(false);
      void translatePending();
    };

    loadAll.current = () => void load();
    void load();
    return () => {
      active = false;
    };
  }, []);

  const retryCategories = async (targets: string[]) => {
    setRetrying(targets);
    for (const target of targets) {
      try {
        merge(await requestCategory(target));
      } catch {
        // Keep the existing failure message for that category.
      }
    }
    setRetrying([]);
    void translatePending();
  };

  const changeLanguage = (next: Language) => {
    setLanguage(next);
    window.localStorage.setItem("doji-brief-language", next);
    if (next !== "English") void translatePending();
  };

  const visible = useMemo(
    () => (category === "All" ? results : results.filter((result) => result.category === category)),
    [category, results],
  );

  const groups = useMemo(() => {
    const items = visible.flatMap((result) => result.items);
    items.sort((a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime());
    return items.reduce<Record<string, DailyBriefItem[]>>((grouped, item) => {
      const label = dateLabel(item.published_at);
      (grouped[label] ??= []).push(item);
      return grouped;
    }, {});
  }, [visible]);

  const notices = visible.filter((result) => result.status !== "ok");

  return (
    <div className="mx-auto max-w-[1380px] p-4 sm:p-6 lg:p-8">
      <header className="border-b border-border pb-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-extrabold text-foreground sm:text-4xl">Daily Brief</h1>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">Real, verified news from around the world.</p>
          </div>
          <LanguageMenu language={language} onChange={changeLanguage} />
        </div>
        <div className="mt-6 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="News categories">
          {categories.map((option) => (
            <Button
              key={option}
              type="button"
              variant="ghost"
              role="tab"
              aria-selected={category === option}
              onClick={() => {
                setCategory(option);
                categoryRef.current = option;
              }}
              className={cn(
                "h-9 shrink-0 rounded-full border border-border px-4 text-xs font-bold text-muted-foreground",
                category === option && "border-accent bg-accent text-primary",
              )}
            >
              {option}
            </Button>
          ))}
        </div>
      </header>

      <div className="mt-7 space-y-9">
        {loading ? (
          <div className="rounded-lg border border-border bg-surface px-6 py-14 text-center">
            <CheckCircle2 className="mx-auto size-8 animate-pulse text-primary" />
            <h2 className="mt-4 text-lg font-extrabold text-foreground">Generating your brief</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">Gathering and verifying stories, one category at a time.</p>
          </div>
        ) : null}
        {Object.entries(groups).map(([date, dateItems]) => (
          <section key={date} aria-labelledby={`date-${date}`}>
            <div className="mb-4 flex items-center gap-3">
              <h2 id={`date-${date}`} className="text-sm font-extrabold text-foreground">{date}</h2>
              <div className="h-px flex-1 bg-border" />
            </div>
            <div className="grid gap-4 xl:grid-cols-2">
              {dateItems.map((item, index) => <NewsCard key={`${item.id}::${index}`} item={item} language={language}
                saved={savedUrls.includes(item.source_url)} saving={savingUrls.has(item.source_url)} onSave={() => void saveStory(item)} />)}
            </div>
          </section>
        ))}
        {!loading && failedRequest ? (
          <div className="rounded-lg border border-border bg-surface px-6 py-14 text-center">
            <CheckCircle2 className="mx-auto size-8 text-primary" />
            <h2 className="mt-4 text-lg font-extrabold text-foreground">Could not load your brief right now</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">Please try again in a moment.</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => loadAll.current()}
              className="mt-5 h-9 rounded-full px-4 text-xs font-bold text-primary"
            >
              Retry
            </Button>
          </div>
        ) : null}
        {!loading && notices.length > 0 ? (
          <div className="grid gap-4 xl:grid-cols-2">
            {notices.map((notice) => (
              <article key={notice.category} className="rounded-lg border border-border bg-card p-5 shadow-card sm:p-6">
                <span className="rounded-full bg-accent px-3 py-1 text-[11px] font-extrabold text-primary">{notice.category} News</span>
                <p className="mt-4 text-sm leading-6 text-muted-foreground">{notice.message}</p>
                {notice.status === "failed" ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={retrying.includes(notice.category)}
                    onClick={() => void retryCategories([notice.category])}
                    className="mt-4 h-9 rounded-full px-4 text-xs font-bold text-primary"
                  >
                    {retrying.includes(notice.category) ? "Retrying…" : "Retry"}
                  </Button>
                ) : null}
              </article>
            ))}
          </div>
        ) : null}
        {!loading && !failedRequest && Object.keys(groups).length === 0 && notices.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface px-6 py-14 text-center">
            <CheckCircle2 className="mx-auto size-8 text-primary" />
            <h2 className="mt-4 text-lg font-extrabold text-foreground">No verified stories yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">Stories will appear here only after their sources and claims pass verification.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}