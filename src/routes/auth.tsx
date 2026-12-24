import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { authErrorMessage, safeReturnPath } from "@/lib/auth-flow";

const searchSchema = z.object({
  redirect: z.string().optional(),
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
  const { redirect, save } = Route.useSearch();
  const destination = safeReturnPath(redirect);
  const navigate = useNavigate();
  const completed = useRef(false);
  const [email, setEmail] = useState("");
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const returnUrl = () => {
    const url = new URL("/auth", window.location.origin);
    url.searchParams.set("redirect", destination);
    if (save) url.searchParams.set("save", save);
    return url.toString();
  };

  useEffect(() => {
    if (authLoading || !user || completed.current) return;
    completed.current = true;
    if (save) void navigate({ to: "/daily-brief", search: { save }, replace: true });
    else void navigate({ href: destination, replace: true });
  }, [authLoading, navigate, destination, save, user]);

  useEffect(() => {
    if (!resendAt) return;
    const update = () => setRemaining(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [resendAt]);

  async function sendCode() {
    if (busy || Date.now() < resendAt) return;
    setBusy(true);
    setError("");
    const address = sentEmail ?? email.trim();
    try {
      const { error: sendError } = await supabase.auth.signInWithOtp({
        email: address,
        options: { shouldCreateUser: true, emailRedirectTo: returnUrl() },
      });
      if (sendError) throw sendError;
      setSentEmail(address);
      setCode("");
      setRemaining(60);
      setResendAt(Date.now() + 60_000);
    } catch (cause) {
      setError(authErrorMessage(cause, "send"));
      // Respect the provider's cooldown even when sending is rate limited.
      if (authErrorMessage(cause, "send") === "Please wait a minute and try again") {
        setRemaining(60);
        setResendAt(Date.now() + 60_000);
      }
    } finally { setBusy(false); }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!sentEmail) { await sendCode(); return; }
    if (!/^\d{6}$/.test(code)) { setError("Enter the six-digit code from your email."); return; }
    setBusy(true);
    setError("");
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({ email: sentEmail, token: code, type: "email" });
      if (verifyError) throw verifyError;
    } catch (cause) { setError(authErrorMessage(cause, "verify")); }
    finally { setBusy(false); }
  }

  async function googleSignIn() {
    setBusy(true);
    setError("");
    try {
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: returnUrl() });
      if (result.error) throw result.error;
      if (result.redirected) return;
      setBusy(false);
    } catch {
      setError("Google sign-in could not be completed. Please try again or use email.");
      setBusy(false);
    }
  }

  if (authLoading || user) return <div role="status" className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">Loading…</div>;

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-4 sm:p-6">
      <section className="w-full max-w-md rounded-lg border border-border bg-background p-6 shadow-card sm:p-8">
        <h1 className="font-display text-2xl font-extrabold text-foreground">Sign in to DOJI</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Continue with Google or a code sent to your email.</p>
        <div className="mt-6">
          <GoogleButton disabled={busy} onClick={() => void googleSignIn()} />
          <div className="my-5 flex items-center gap-3"><div className="h-px flex-1 bg-border" /><span className="text-xs font-semibold text-muted-foreground">or</span><div className="h-px flex-1 bg-border" /></div>
        </div>
        <form onSubmit={submit} className="space-y-4">
          {sentEmail ? <>
            <p role="status" className="text-sm text-muted-foreground">Check {sentEmail} for your sign-in code.</p>
            <div className="space-y-2">
              <Label htmlFor="auth-code">Six-digit code</Label>
              <Input key={sentEmail} id="auth-code" type="text" inputMode="numeric" autoComplete="one-time-code" autoFocus required pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} onPaste={(event) => { event.preventDefault(); setCode(event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6)); }} className="text-center text-xl tracking-[0.35em]" />
            </div>
          </> : <div className="space-y-2">
            <Label htmlFor="auth-email">Email</Label>
            <Input id="auth-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>}
          {error && <p role="alert" className="text-sm font-semibold text-foreground">{error}</p>}
          <Button type="submit" disabled={busy || (!sentEmail && remaining > 0)} className="h-11 w-full">{busy ? "Please wait…" : sentEmail ? "Verify" : "Send code"}</Button>
        </form>
        {sentEmail && <div className="mt-4 flex items-center justify-between gap-3">
          <Button type="button" variant="ghost" disabled={busy || remaining > 0} onClick={() => void sendCode()}>{remaining > 0 ? `Resend code (${remaining}s)` : "Resend code"}</Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => { setSentEmail(null); setCode(""); setError(""); }}>Change email</Button>
        </div>}
      </section>
    </div>
  );
}
