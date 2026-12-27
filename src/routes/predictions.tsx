import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CommunityPick } from "@/components/community-pick";
import { F1ModelPanel } from "@/components/f1-model-panel";
import { useVotes } from "@/hooks/use-votes";
import { picks } from "@/lib/catalog";
import { sportMeta } from "@/lib/sport-meta";
import { SPORTS, type Sport } from "@/lib/sports/types";

export const Route = createFileRoute("/predictions")({
  head: () => ({
    meta: [
      { title: "Predictions — Ultimate Fan AI" },
      {
        name: "description",
        content:
          "A backtested Formula 1 podium model with its real scores, plus community picks with real vote counts.",
      },
      { property: "og:title", content: "Predictions — Ultimate Fan AI" },
    ],
  }),
  component: PredictionsPage,
});

function PredictionsPage() {
  const [filter, setFilter] = useState<"all" | Sport>("all");
  const votesFor = useVotes();
  const shown = picks.filter((p) => filter === "all" || p.sport === filter);

  return (
    <main className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6">
      <h1 className="text-4xl font-bold tracking-tight">Predictions</h1>
      <F1ModelPanel />

      <section className="space-y-5" aria-labelledby="community-picks">
        <div className="space-y-2">
          <h2 id="community-picks" className="text-2xl font-bold tracking-tight">
            Community picks
          </h2>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Sample questions for taking part, not forecasts of scheduled events and not produced by
            the model. Agreeing with one earns a participation point; nothing is scored as right or
            wrong.
          </p>
        </div>
        <div role="group" aria-label="Filter picks by sport" className="flex flex-wrap gap-2">
          {(["all", ...SPORTS] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`rounded-sm border px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === f
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {f === "all" ? "All" : sportMeta[f].label}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((pick) => (
            <CommunityPick key={pick.id} pick={pick} votes={votesFor(pick.id)} />
          ))}
        </div>
      </section>
    </main>
  );
}
