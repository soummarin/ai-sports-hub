import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { getSupabaseConfig } from "@/integrations/supabase/config";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { reset?: true } =>
    search["reset"] ? { reset: true } : {},
  head: () => ({
    meta: [
      { title: "Sign in — Ultimate Fan AI" },
      { name: "description", content: "Sign in to save favorites, vote and keep a squad." },
    ],
  }),
  component: AuthPage,
});

type Mode = "sign-in" | "sign-up" | "forgot" | "new-password";
const COPY: Record<Mode, { title: string; action: string }> = {
  "sign-in": { title: "Sign in", action: "Sign in" },
  "sign-up": { title: "Create your account", action: "Create account" },
  forgot: { title: "Reset your password", action: "Send reset link" },
  "new-password": { title: "Choose a new password", action: "Save password" },
};

/** Asks the project which sign-in methods it offers, so no dead button is shown. */
async function fetchGoogleEnabled() {
  const config = getSupabaseConfig();
  if (!config) return false;
  const response = await fetch(`${config.url}/auth/v1/settings`, {
    headers: { apikey: config.key },
  });
  if (!response.ok) return false;
  const settings = (await response.json()) as { external?: { google?: boolean } };
  return settings.external?.google === true;
}

const inputClass =
  "w-full rounded-sm border border-border bg-background px-3 py-2 text-sm font-normal focus:border-accent";

function AuthPage() {
  const navigate = useNavigate();
  const { reset } = Route.useSearch();
  const { user, loading } = useAuth();
  const configured = getSupabaseConfig() !== null;
  const [chosen, setMode] = useState<Mode>("sign-in");
  const mode: Mode = reset && user ? "new-password" : chosen;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const google = useQuery({
    queryKey: ["google-enabled"],
    queryFn: fetchGoogleEnabled,
    enabled: configured,
    staleTime: Infinity,
  });

  useEffect(() => {
    if (!loading && user && !reset) void navigate({ to: "/", replace: true });
  }, [user, loading, reset, navigate]);

  const run = async (action: () => Promise<{ error: Error | null } | void>) => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const result = await action();
      if (result?.error) throw result.error;
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      if (mode === "sign-in") return supabase.auth.signInWithPassword({ email, password });
      if (mode === "forgot") {
        const result = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth?reset=true`,
        });
        if (!result.error)
          setNotice(`If ${email} has an account, a reset link is on its way. Check your inbox.`);
        return result;
      }
      if (mode === "new-password") {
        const result = await supabase.auth.updateUser({ password });
        if (!result.error) await navigate({ to: "/profile" });
        return result;
      }
      const result = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/onboarding` },
      });
      // Without a session the project requires the address to be confirmed first.
      if (!result.error && !result.data.session) {
        setPassword("");
        setMode("sign-in");
        setNotice(
          `Check ${email} for a confirmation link, then sign in. If you already had an account, just sign in.`,
        );
      }
      return result;
    });
  };

  const switchTo = (next: Mode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };
  const linkClass = "block w-full text-center text-xs text-muted-foreground hover:text-accent";

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-md flex-col justify-center px-4 py-10 sm:px-6">
      <div className="space-y-6 rounded-sm border border-border bg-card p-6 sm:p-8">
        <header className="space-y-2 text-center">
          <span className="mx-auto grid size-9 place-items-center rounded-sm bg-accent text-accent-foreground">
            <Sparkles className="size-4" strokeWidth={2.5} aria-hidden />
          </span>
          <h1 className="text-2xl font-bold tracking-tight">{COPY[mode].title}</h1>
          <p className="text-xs text-muted-foreground">
            An account keeps your favorites and Fantasy squad, and lets you vote.
          </p>
        </header>

        {!configured ? (
          <p
            role="status"
            className="rounded-sm border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-200"
          >
            Accounts are unavailable because no Supabase project is configured. Everything that does
            not need an account still works.
          </p>
        ) : (
          <>
            {google.data && (mode === "sign-in" || mode === "sign-up") && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void run(() =>
                      supabase.auth.signInWithOAuth({
                        provider: "google",
                        options: { redirectTo: window.location.origin },
                      }),
                    )
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-sm border border-border bg-background px-4 py-2.5 text-sm font-semibold transition-colors hover:border-accent disabled:opacity-50"
                >
                  <GoogleIcon /> Continue with Google
                </button>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="h-px flex-1 bg-border" />
                  or use your email
                  <span className="h-px flex-1 bg-border" />
                </div>
              </>
            )}

            {notice && (
              <p
                role="status"
                className="rounded-sm border border-accent/40 bg-accent/10 p-3 text-sm text-accent"
              >
                {notice}
              </p>
            )}

            <form onSubmit={submit} className="space-y-4">
              {mode !== "new-password" && (
                <label className="block space-y-1.5 text-sm font-semibold">
                  Email
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </label>
              )}
              {mode !== "forgot" && (
                <label className="block space-y-1.5 text-sm font-semibold">
                  Password
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={inputClass}
                  />
                  {mode !== "sign-in" && (
                    <span className="block text-xs font-normal text-muted-foreground">
                      At least 6 characters
                    </span>
                  )}
                </label>
              )}
              {error && (
                <p
                  role="alert"
                  className="rounded-sm border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-sm bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground disabled:opacity-50"
              >
                {busy ? "Please wait…" : COPY[mode].action}
              </button>
            </form>

            {mode !== "new-password" && (
              <div className="space-y-3">
                <button
                  type="button"
                  className={linkClass}
                  onClick={() => switchTo(mode === "sign-in" ? "sign-up" : "sign-in")}
                >
                  {mode === "sign-in" ? "Need an account? Sign up" : "Back to sign in"}
                </button>
                {mode === "sign-in" && (
                  <button type="button" className={linkClass} onClick={() => switchTo("forgot")}>
                    Forgot your password?
                  </button>
                )}
              </div>
            )}
          </>
        )}

        <Link to="/" className={linkClass}>
          Continue without an account
        </Link>
      </div>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.45-1.7 4.25-5.5 4.25-3.3 0-6-2.74-6-6.1s2.7-6.1 6-6.1c1.88 0 3.14.8 3.86 1.49l2.63-2.53C16.85 3.65 14.66 2.7 12 2.7 6.92 2.7 2.8 6.82 2.8 11.9S6.92 21.1 12 21.1c6.92 0 9.5-4.85 9.5-7.4 0-.5-.05-1-.13-1.5H12z"
      />
    </svg>
  );
}
