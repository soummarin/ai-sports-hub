import { CheckCircle2, CloudOff, Loader2 } from "lucide-react";
import { useFavorites, type SyncStatus } from "@/hooks/use-favorites";
import { favoriteOptions, sportMeta } from "@/lib/sport-meta";
import { SPORTS } from "@/lib/sports/types";

export function FavoritePicker() {
  const { has, toggle, syncStatus } = useFavorites();
  const locked = syncStatus === "loading" || syncStatus === "load-error";
  return (
    <div className="space-y-6">
      {SPORTS.map((sport) => (
        <fieldset key={sport} disabled={locked} className="space-y-3 disabled:opacity-60">
          <legend className="mono-label mb-3 w-full border-b border-border pb-2">
            {sportMeta[sport].label}
          </legend>
          <div className="flex flex-wrap gap-2">
            {favoriteOptions[sport].map((name) => {
              const active = has(sport, name);
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggle(sport, name)}
                  className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "border-accent bg-accent text-accent-foreground"
                      : "border-border bg-card text-foreground hover:border-accent/40"
                  }`}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

const SYNC: Record<SyncStatus, { label: string; tone: "busy" | "good" | "bad" | "plain" }> = {
  local: { label: "Saved in this browser", tone: "plain" },
  loading: { label: "Loading your favorites", tone: "busy" },
  syncing: { label: "Saving", tone: "busy" },
  synced: { label: "Saved to your account", tone: "good" },
  "load-error": { label: "Your saved favorites could not be loaded", tone: "bad" },
  "save-error": { label: "Not saved to your account yet", tone: "bad" },
};

export function SyncBadge() {
  const { syncStatus, retry } = useFavorites();
  const { label, tone } = SYNC[syncStatus];
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 text-xs ${tone === "bad" ? "text-destructive" : tone === "good" ? "text-accent" : "text-muted-foreground"}`}
    >
      {tone === "busy" && <Loader2 className="size-3 animate-spin" aria-hidden />}
      {tone === "good" && <CheckCircle2 className="size-3" aria-hidden />}
      {tone === "bad" && <CloudOff className="size-3" aria-hidden />}
      {label}
      {tone === "bad" && (
        <button type="button" onClick={retry} className="underline underline-offset-2">
          Retry
        </button>
      )}
    </span>
  );
}
