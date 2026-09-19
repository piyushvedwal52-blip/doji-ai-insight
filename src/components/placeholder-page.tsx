import { Sparkles } from "lucide-react";

export function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-76px)] max-w-[1540px] items-center justify-center p-5 sm:p-8">
      <section className="w-full max-w-2xl rounded-lg border border-border bg-surface px-6 py-16 text-center shadow-card sm:px-12">
        <div className="mx-auto flex size-12 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-blue">
          <Sparkles className="size-5" />
        </div>
        <p className="mt-6 text-xs font-bold uppercase text-primary">DOJI Intelligence</p>
        <h1 className="mt-3 font-display text-3xl font-bold text-foreground sm:text-4xl">{title}</h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-muted-foreground">
          This intelligence workspace is ready for the next stage of development.
        </p>
      </section>
    </div>
  );
}