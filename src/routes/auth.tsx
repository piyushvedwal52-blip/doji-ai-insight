import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

const searchSchema = z.object({
  redirect: z.enum(["/", "/daily-brief", "/brain", "/deep-research"]).optional(),
  save: z.string().url().max(8000).optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: searchSchema,
  head: () => ({ meta: [
    { title: "Sign in — DOJI" },
    { name: "description", content: "Sign in to your DOJI Brain and Deep Research account." },
    { property: "og:title", content: "Sign in — DOJI" },
    { property: "og:description", content: "Access your DOJI intelligence account on any device." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: AuthPage,
});

function GoogleButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex h-11 w-full items-center justify-center rounded-md border px-3 text-sm font-medium leading-5 disabled:opacity-60"
      style={{ backgroundColor: "#FFFFFF", borderColor: "#747775", color: "#1F1F1F" }}
    >
      <svg aria-hidden="true" className="mr-2.5 size-[18px] shrink-0" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
      Continue with Google
    </button>
  );
}

function AuthPage() {
  const { user, loading: authLoading } = useAuth();
  const { redirect = "/", save } = Route.useSearch();
  const navigate = useNavigate();
  const completed = useRef(false);
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const returnUrl = () => {
    const url = new URL("/auth", window.location.origin);
    if (redirect !== "/") url.searchParams.set("redirect", redirect);
    if (save) url.searchParams.set("save", save);
    return url.toString();
  };

  useEffect(() => {
    if (authLoading || !user || completed.current) return;
    completed.current = true;
    if (save) {
      void navigate({ to: "/daily-brief", search: { save }, replace: true });
    } else {
      void navigate({ href: redirect, replace: true });
    }
  }, [authLoading, navigate, redirect, save, user]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (resetError) throw resetError;
        setNotice("Check your email for a password reset link.");
        return;
      }
      if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: name.trim() },
            emailRedirectTo: returnUrl(),
          },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setNotice("Check your email to confirm your account, then sign in.");
          return;
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signInError) throw signInError;
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not continue. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function googleSignIn() {
    setBusy(true);
    setError("");
    try {
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: returnUrl() });
      if (result.error) throw result.error;
      if (result.redirected) return;
    } catch {
      setError("Google sign-in could not be completed. Please try again or use email.");
      setBusy(false);
    }
  }

  const changeMode = (next: typeof mode) => {
    setMode(next);
    setError("");
    setNotice("");
  };

  return (
    <div className="mx-auto flex max-w-[1100px] justify-center p-4 py-10 sm:p-6 lg:p-8 lg:py-14">
      <section className="w-full max-w-md rounded-lg border border-border bg-background p-6 shadow-card sm:p-8">
        <h1 className="font-display text-2xl font-extrabold text-foreground">
          {mode === "signin" ? "Welcome back" : mode === "signup" ? "Create your account" : "Reset your password"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {mode === "forgot" ? "Enter your email and we’ll send you a reset link." : "Keep your Brain and research history available on every device."}
        </p>

        {mode !== "forgot" && <div className="mt-6 grid grid-cols-2 rounded-md bg-surface p-1">
          <button type="button" onClick={() => changeMode("signin")} className={`rounded px-3 py-2 text-sm font-bold ${mode === "signin" ? "bg-background text-primary shadow-sm" : "text-muted-foreground"}`}>Sign in</button>
          <button type="button" onClick={() => changeMode("signup")} className={`rounded px-3 py-2 text-sm font-bold ${mode === "signup" ? "bg-background text-primary shadow-sm" : "text-muted-foreground"}`}>Sign up</button>
        </div>}

        {mode !== "forgot" && <div className="mt-5">
          <GoogleButton disabled={busy || authLoading} onClick={() => void googleSignIn()} />
          <div className="my-5 flex items-center gap-3"><div className="h-px flex-1 bg-border" /><span className="text-xs font-semibold text-muted-foreground">or</span><div className="h-px flex-1 bg-border" /></div>
        </div>}

        <form onSubmit={submit} className="space-y-4">
          {mode === "signup" && <div className="space-y-2">
            <Label htmlFor="auth-name">Name</Label>
            <Input id="auth-name" autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
          </div>}
          <div className="space-y-2">
            <Label htmlFor="auth-email">Email</Label>
            <Input id="auth-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          {mode !== "forgot" && <div className="space-y-2">
            <Label htmlFor="auth-password">Password</Label>
            <Input id="auth-password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} />
          </div>}
          {error && <p role="alert" className="text-sm font-semibold text-foreground">{error}</p>}
          {notice && <p role="status" className="rounded-md border border-border bg-surface p-3 text-sm text-muted-foreground">{notice}</p>}
          <Button type="submit" disabled={busy || authLoading} className="h-11 w-full">
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
          </Button>
        </form>

        {mode === "signin" && <button type="button" onClick={() => changeMode("forgot")} className="mt-4 w-full text-center text-sm font-bold text-primary">Forgot password?</button>}
        {mode === "forgot" && <Button type="button" variant="ghost" onClick={() => { changeMode("signin"); toast.dismiss(); }} className="mt-3 w-full">Back to sign in</Button>}
      </section>
    </div>
  );
}
