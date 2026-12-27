import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueries } from "@tanstack/react-query";
import { ArrowRight, Sparkles } from "lucide-react";

import heroMain from "@/assets/hero-main.jpg";
import heroFootball from "@/assets/hero-football.jpg";
import heroF1 from "@/assets/hero-f1.jpg";
import heroNba from "@/assets/hero-nba.jpg";
import heroUfc from "@/assets/hero-ufc.jpg";

import { BriefCard } from "@/components/brief-card";
import { ErrorBlock, LoadingBlock } from "@/components/data-state";
import { DebateCard } from "@/components/debate-card";
import { LiveRail } from "@/components/live-rail";
import { SourceBadge } from "@/components/source-badge";
import { SportTile } from "@/components/sport-tile";
import { useFavorites } from "@/hooks/use-favorites";
import { useVotes } from "@/hooks/use-votes";
import { debates } from "@/lib/catalog";
import { sportMeta } from "@/lib/sport-meta";
import { isFavoriteName } from "@/lib/sports/names";
import { hubQuery } from "@/lib/sports/sports.functions";
import type { Brief } from "@/lib/sports/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ultimate Fan AI — Sports data, an AI analyst and an F1 model" },
      {
        name: "description",
        content:
          "Real Formula 1 and football data, a sports assistant grounded in that data, and a backtested F1 podium model.",
      },
    ],
  }),
  component: Home,
});

const TILES = [
  ["/f1", "F1", "f1", heroF1],
  ["/football", "FB", "football", heroFootball],
  ["/nba", "NB", "nba", heroNba],
  ["/ufc", "UF", "ufc", heroUfc],
] as const;

function Home() {
  const { sports, list, syncStatus } = useFavorites();
  const votesFor = useVotes();
  const hubs = useQueries({ queries: [hubQuery("f1"), hubQuery("bl1"), hubQuery("pl")] });
  const loading = hubs.some((h) => h.isPending);

  // Briefs naming a favorite come first, then favorite sports, then the rest.
  const score = (brief: Brief) =>
    list.some((f) => isFavoriteName([f], brief.sport, brief.headline))
      ? 2
      : sports.includes(brief.sport)
        ? 1
        : 0;
  const briefs = hubs
    .flatMap((h) => h.data?.briefs ?? [])
    // An out-of-date table must not become a headline.
    .filter((b) => b.source.status !== "stale")
    .sort((a, b) => score(b) - score(a));
  const [lead, ...rest] = briefs;

  return (
    <main className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 lg:py-10">
      {list.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-sm border border-accent/30 bg-accent/5 px-4 py-2.5 text-xs">
          <Sparkles className="size-3.5 text-accent" aria-hidden />
          <span className="text-muted-foreground">
            Feed ordered for your {list.length} {list.length === 1 ? "favorite" : "favorites"}:{" "}
            {sports.map((s) => sportMeta[s].label).join(", ")}
          </span>
          <Link to="/onboarding" className="ml-auto text-accent hover:underline">
            Edit
          </Link>
        </div>
      ) : (
        syncStatus !== "loading" && (
          <Link
            to="/onboarding"
            className="flex items-center gap-2 rounded-sm border border-dashed border-border px-4 py-2.5 text-xs text-muted-foreground hover:border-accent hover:text-foreground"
          >
            <Sparkles className="size-3.5 text-accent" aria-hidden />
            Pick your favorite teams and drivers to order this feed
            <ArrowRight className="ml-auto size-3.5 text-accent" aria-hidden />
          </Link>
        )
      )}

      <section className="relative flex min-h-80 flex-col justify-end overflow-hidden rounded-md border border-border bg-card lg:min-h-[32rem]">
        <img
          src={heroMain}
          alt=""
          className="absolute inset-0 size-full object-cover opacity-55"
          width={1920}
          height={900}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent" />
        <div className="relative z-10 max-w-3xl space-y-4 p-6 sm:p-10">
          <h1 className="text-balance text-3xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
            {lead?.headline ?? "Sports data you can check, and an AI that reads it"}
          </h1>
          <p className="max-w-xl text-pretty text-sm text-muted-foreground sm:text-base">
            {lead?.body ??
              "Formula 1 and football from open data sources, with a model that shows its real track record."}
          </p>
          {lead && <SourceBadge source={lead.source} />}
          <div>
            <Link
              to={lead?.sport === "football" ? "/football" : "/f1"}
              className="inline-flex items-center gap-2 text-sm font-semibold hover:text-accent"
            >
              See the full table <ArrowRight className="size-3.5 text-accent" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <LiveRail />

      <section className="grid gap-8 md:grid-cols-3">
        <div className="space-y-4 md:col-span-2">
          <h2 className="mono-label border-b border-border pb-2">Sport hubs</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {TILES.map(([to, code, sport, image]) => (
              <SportTile key={to} to={to} code={code} image={image} {...sportMeta[sport]} />
            ))}
          </div>
          <Link
            to="/predictions"
            className="flex items-center justify-between gap-4 rounded-md border border-accent/30 bg-accent/5 p-5 hover:border-accent"
          >
            <span>
              <span className="block font-semibold">F1 podium model</span>
              <span className="text-sm text-muted-foreground">
                Compare its predictions with what really happened, race by race.
              </span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-accent" aria-hidden />
          </Link>
        </div>
        <aside className="space-y-6">
          <div className="space-y-3">
            <h2 className="mono-label border-b border-border pb-2">Community debate</h2>
            {debates[0] && <DebateCard debate={debates[0]} votes={votesFor(debates[0].id)} />}
            <Link to="/debates" className="block text-right text-xs text-accent hover:underline">
              All debates
            </Link>
          </div>
          <div className="rounded-sm border border-border bg-elev-1 p-4">
            <h2 className="mb-2 text-sm font-bold">Sports GPT</h2>
            <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
              Ask about F1 and football standings, results and fixtures. Answers list the data they
              were given.
            </p>
            <Link
              to="/chat"
              className="flex items-center justify-between border border-border bg-background px-3 py-2 text-xs hover:border-accent"
            >
              Ask a question <ArrowRight className="size-3.5 text-accent" aria-hidden />
            </Link>
          </div>
        </aside>
      </section>

      <section className="space-y-6">
        <div className="space-y-1 border-b border-border pb-2">
          <h2 className="mono-label">Data briefs</h2>
          <p className="text-xs text-muted-foreground">
            Written by fixed rules from source data, not by an AI.
          </p>
        </div>
        {rest.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {rest.map((brief) => (
              <BriefCard key={brief.headline} brief={brief} highlighted={score(brief) > 0} />
            ))}
          </div>
        ) : loading ? (
          <LoadingBlock label="Loading data briefs" />
        ) : (
          <ErrorBlock
            message="No briefs are available because the data sources did not respond."
            onRetry={() => hubs.forEach((h) => void h.refetch())}
          />
        )}
      </section>
    </main>
  );
}
