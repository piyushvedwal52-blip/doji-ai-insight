import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Reset password — DOJI" },
    { name: "description", content: "Choose a new password for your DOJI account." },
    { property: "og:title", content: "Reset password — DOJI" },
    { property: "og:description", content: "Securely choose a new DOJI account password." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const parameters = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    setRecovery(parameters.get("type") === "recovery");
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password !== confirmation) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      toast.success("Password updated");
      await navigate({ to: "/auth", replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update your password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-[1100px] justify-center p-4 py-10 sm:p-6 lg:p-8 lg:py-14">
      <section className="w-full max-w-md rounded-lg border border-border bg-background p-6 shadow-card sm:p-8">
        <h1 className="font-display text-2xl font-extrabold text-foreground">Choose a new password</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Use at least eight characters for your DOJI account.</p>
        {!recovery ? (
          <p role="alert" className="mt-5 rounded-md border border-border bg-surface p-3 text-sm text-muted-foreground">Open the password reset link from your email to continue.</p>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="space-y-2"><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="confirm-password">Confirm new password</Label><Input id="confirm-password" type="password" autoComplete="new-password" required minLength={8} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></div>
            {error && <p role="alert" className="text-sm font-semibold text-foreground">{error}</p>}
            <Button type="submit" disabled={busy} className="h-11 w-full">{busy ? "Updating…" : "Update password"}</Button>
          </form>
        )}
      </section>
    </div>
  );
}
