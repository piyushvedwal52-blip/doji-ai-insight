import { Link } from "@tanstack/react-router";
import { LockKeyhole } from "lucide-react";

import { Button } from "@/components/ui/button";

export function SignInRequired({ title, description, redirect }: {
  title: string;
  description: string;
  redirect: "/brain" | "/deep-research";
}) {
  return (
    <div className="mx-auto max-w-[1100px] p-4 sm:p-6 lg:p-8">
      <section className="mx-auto mt-10 max-w-md rounded-lg border border-border bg-background p-6 text-center shadow-card">
        <LockKeyhole className="mx-auto size-7 text-primary" />
        <h1 className="mt-4 font-display text-2xl font-extrabold text-foreground">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
        <Button asChild className="mt-5">
          <Link to="/auth" search={{ redirect }}>Sign in to continue</Link>
        </Button>
      </section>
    </div>
  );
}
