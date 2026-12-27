import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, CalendarDays, MapPin, Sparkles, Trophy } from "lucide-react";
import { AiOutput, AiUnavailableNotice, useAiAvailable } from "@/components/ai-output";
import { SourceBadge } from "@/components/source-badge";
import { useAiText } from "@/hooks/use-ai-text";
import type { EntityDetails } from "@/lib/sports/entities.server";

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

const PREVIEW_PROMPT =
  "Write a short profile analysis from the verified data about this subject: current form, main strength, biggest concern and what to watch next. If the data is a sample or is missing recent results, say so.";

function AiPreview({ details }: { details: EntityDetails }) {
  const ai = useAiText();
  const available = useAiAvailable();
  const isDemo = details.source.status === "demo";
  return (
    <section className="space-y-4 rounded-md border border-accent/25 bg-card p-5 lg:sticky lg:top-24">
      <h2 className="mono-label flex items-center gap-2 border-b border-border pb-3">
        <Sparkles className="size-3.5 text-accent" aria-hidden /> AI analysis
      </h2>
      <AiUnavailableNotice />
      {isDemo ? (
        <p className="text-sm text-muted-foreground">
          AI analysis is turned off for sample profiles, because there is no real data to analyse.
        </p>
      ) : (
        <>
          <button
            type="button"
            onClick={() => ai.generate(PREVIEW_PROMPT, { type: details.kind, id: details.id })}
            disabled={ai.streaming || !available}
            className="inline-flex w-full items-center justify-center gap-2 rounded-sm border border-accent bg-accent/10 px-4 py-2.5 text-sm font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-60"
          >
            {ai.streaming ? "Generating…" : ai.text ? "Generate again" : "Generate analysis"}
          </button>
          <AiOutput
            {...ai}
            placeholder="The model will be given the facts and results on this page."
          />
        </>
      )}
    </section>
  );
}

export function EntityProfile({ details }: { details: EntityDetails }) {
  const backPath = details.sport === "f1" ? "/f1" : details.sport === "nba" ? "/nba" : "/football";
  const initials = details.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("");

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:py-10">
      <Link
        to={backPath}
        className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground transition-colors hover:text-accent"
      >
        <ArrowLeft className="size-3" /> Back to{" "}
        {details.sport === "f1" ? "Formula 1" : details.sport === "nba" ? "NBA" : "Football"}
      </Link>

      <header className="scan-effect relative overflow-hidden rounded-md border border-border bg-card p-6 sm:p-8">
        <div className="relative z-10 grid gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:items-center">
          <div className="flex size-24 items-center justify-center rounded-md border border-accent/30 bg-accent/10 font-display text-3xl font-bold text-accent shadow-glow sm:size-28">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-sm border border-accent/30 bg-accent/10 px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-widest text-accent">
                {details.kind === "driver" ? "Driver profile" : "Team profile"}
              </span>
              <SourceBadge source={details.source} />
            </div>
            <h1 className="mt-3 break-words font-display text-4xl font-bold tracking-tight sm:text-6xl">
              {details.name}
            </h1>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-accent">
              {details.subtitle}
            </p>
          </div>
        </div>
      </header>

      {details.source.note && (
        <div className="flex items-start gap-3 rounded-md border border-accent/25 bg-accent/5 p-4 text-sm text-muted-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-accent" />
          <p>{details.source.note}</p>
        </div>
      )}

      <section aria-labelledby="profile-facts" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {details.facts.map((fact) => (
          <div key={fact.label} className="rounded-md border border-border bg-card p-4">
            <p className="mono-label">{fact.label}</p>
            <p className="mt-2 break-words text-sm font-semibold">{fact.value}</p>
          </div>
        ))}
      </section>
      <h2 id="profile-facts" className="sr-only">
        Profile facts
      </h2>

      <section>
        <p className="mono-label flex items-center gap-2 border-b border-border pb-2">
          <Trophy className="size-3.5 text-accent" /> Performance snapshot
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {details.stats.map((stat) => (
            <div key={stat.label} className="rounded-md border border-border bg-elev-1 p-5">
              <p className="mono-label">{stat.label}</p>
              <p className="mt-2 break-words font-mono text-2xl font-bold text-accent">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]">
        <section>
          <div className="flex items-center justify-between border-b border-border pb-2">
            <p className="mono-label flex items-center gap-2">
              <CalendarDays className="size-3.5 text-accent" /> Recent{" "}
              {details.kind === "driver" ? "races" : "matches"}
            </p>
            <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
              Latest {details.recent.length}
            </span>
          </div>
          {details.recent.length ? (
            <div className="mt-4 space-y-3">
              {details.recent.map((result) => (
                <article
                  key={result.id}
                  className="rounded-md border border-border bg-card p-4 transition-colors hover:border-accent/35"
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
                    <div className="min-w-0">
                      <p className="mono-label text-[9px] text-accent">{result.competition}</p>
                      <h3 className="mt-1 text-sm font-semibold sm:text-base">{result.title}</h3>
                      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>{formatDate(result.date)}</span>
                        {result.venue && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3" aria-hidden /> {result.venue}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-xl font-bold">{result.score}</p>
                      <span
                        className={`mt-1 inline-block rounded-sm px-2 py-0.5 font-mono text-[10px] font-bold ${result.result === "W" || /^P1$/.test(result.result) ? "bg-accent/10 text-accent" : result.result === "L" || result.result === "Retired" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"}`}
                      >
                        {result.result}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-4 rounded-md border border-dashed border-border bg-card p-8 text-center">
              <p className="text-sm font-medium">No recent results in this data source</p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                No results have been invented to fill this space.
              </p>
            </div>
          )}
        </section>
        <AiPreview details={details} />
      </div>
    </main>
  );
}

export function EntityRouteError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <p className="mono-label text-destructive">Profile unavailable</p>
      <h1 className="mt-3 text-3xl font-bold">This profile did not load</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Retry the provider request, or return to the home feed.
      </p>
      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground"
        >
          Retry
        </button>
        <Link to="/" className="rounded-sm border border-border px-4 py-2 text-sm font-semibold">
          Home
        </Link>
      </div>
    </main>
  );
}

export function EntityNotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <p className="mono-label text-accent">404 / profile</p>
      <h1 className="mt-3 text-3xl font-bold">Profile not found</h1>
      <Link
        to="/"
        className="mt-6 rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground"
      >
        Back to feed
      </Link>
    </main>
  );
}
