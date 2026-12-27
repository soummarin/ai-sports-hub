import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Swords } from "lucide-react";
import { AiOutput, AiUnavailableNotice, useAiAvailable } from "@/components/ai-output";
import { VoteSplit } from "@/components/debate-card";
import { useAiText } from "@/hooks/use-ai-text";
import { useRankingParticipation } from "@/hooks/use-ranking";
import { useVotes } from "@/hooks/use-votes";
import { bumpActivity } from "@/lib/activity";
import { debates } from "@/lib/catalog";
import { sportMeta } from "@/lib/sport-meta";

export const Route = createFileRoute("/debates/$id")({
  loader: ({ params }) => {
    const debate = debates.find((d) => d.slug === params.id);
    if (!debate) throw notFound();
    return { debate };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.debate.title ?? "Debate"} — Ultimate Fan AI` },
      { name: "description", content: loaderData?.debate.title ?? "Community debate" },
    ],
  }),
  component: DebatePage,
});

type Side = "a" | "b";

function DebatePage() {
  const { debate } = Route.useLoaderData();
  const { user, membership, entries, saveMutation } = useRankingParticipation();
  const votes = useVotes()(debate.id);
  const saved = entries.data?.find((entry) => entry.catalog_id === debate.id)?.choice;
  const linkClass = "text-sm text-accent underline-offset-2 hover:underline";

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <Link
        to="/debates"
        className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-accent"
      >
        <ArrowLeft className="size-3" aria-hidden /> All debates
      </Link>
      <header className="space-y-4">
        <p className="mono-label">{sportMeta[debate.sport].label}</p>
        <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">
          {debate.title}
        </h1>
        <VoteSplit debate={debate} votes={votes} />
        <p className="text-xs text-muted-foreground">
          One vote per member, worth one participation point.
        </p>
        {!user ? (
          <Link to="/auth" className={linkClass}>
            Sign in to vote
          </Link>
        ) : (
          membership.isSuccess &&
          !membership.data && (
            <Link to="/leaderboard" className={linkClass}>
              Join the ranking to vote
            </Link>
          )
        )}
        {(saveMutation.isError || entries.isError || membership.isError) && (
          <p role="alert" className="text-sm text-destructive">
            Your vote could not be saved or loaded. Please try again.
          </p>
        )}
        <AiUnavailableNotice />
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        {(["a", "b"] as const).map((side: Side) => (
          <DebateSide
            key={side}
            name={debate[side]}
            opponent={debate[side === "a" ? "b" : "a"]}
            title={debate.title}
            voted={saved === side}
            canVote={Boolean(membership.data) && entries.isSuccess && !saved}
            saving={saveMutation.isPending}
            onVote={() =>
              saveMutation.mutate(
                { data: { catalogId: debate.id, choice: side } },
                { onSuccess: () => bumpActivity("debates") },
              )
            }
          />
        ))}
      </div>
    </main>
  );
}

function DebateSide(props: {
  name: string;
  opponent: string;
  title: string;
  voted: boolean;
  canVote: boolean;
  saving: boolean;
  onVote: () => void;
}) {
  const { name, opponent, title, voted, canVote, saving, onVote } = props;
  const ai = useAiText();
  const available = useAiAvailable();
  return (
    <section className="flex flex-col gap-4 rounded-sm border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Swords className="size-4 text-accent" aria-hidden /> Case for {name}
        </h2>
        <button
          type="button"
          onClick={() =>
            ai.generate(
              `Debate: "${title}". Argue for ${name} over ${opponent} in 4 or 5 short points. This is a historical opinion piece from general knowledge: only use well-known career facts you are sure of, and leave out any figure you are not sure of.`,
            )
          }
          disabled={ai.streaming || !available}
          className="rounded-sm border border-accent/30 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent disabled:opacity-40"
        >
          {ai.streaming ? "Writing…" : ai.text ? "Rewrite" : "Write AI case"}
        </button>
      </div>
      <AiOutput
        {...ai}
        placeholder="AI opinion from general knowledge. It is not checked against a data source."
      />
      <button
        type="button"
        onClick={onVote}
        disabled={!canVote || saving}
        className={`mt-auto w-full rounded-sm border px-3 py-2 text-sm font-bold transition-colors ${
          voted
            ? "border-accent bg-accent text-accent-foreground"
            : "border-accent bg-accent/10 text-accent hover:bg-accent/20 disabled:opacity-50"
        }`}
      >
        {voted ? `Voted ${name} ✓` : saving ? "Saving vote…" : `Vote ${name}`}
      </button>
    </section>
  );
}
