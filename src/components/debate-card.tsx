import type { Debate } from "@/lib/catalog";
import { debateSplit } from "@/lib/community";

/** Real vote split. `votes` is null when totals could not be read. */
export function VoteSplit({
  debate,
  votes,
}: {
  debate: Debate;
  votes: Record<string, number> | null | undefined;
}) {
  const split = votes ? debateSplit(votes) : null;
  if (!split) {
    return (
      <p className="text-xs text-muted-foreground">
        {votes === null
          ? "Vote totals are unavailable."
          : votes === undefined
            ? "Loading votes…"
            : "No votes yet."}
      </p>
    );
  }
  return (
    <div>
      <div className="mb-2 flex h-1.5 gap-1 overflow-hidden rounded-full" aria-hidden>
        <div className="h-full bg-accent" style={{ width: `${split.pctA}%` }} />
        <div className="h-full bg-secondary" style={{ width: `${split.pctB}%` }} />
      </div>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>
          {debate.a} {split.pctA}%
        </span>
        <span>
          {split.total} {split.total === 1 ? "vote" : "votes"}
        </span>
        <span>
          {debate.b} {split.pctB}%
        </span>
      </div>
    </div>
  );
}

export function DebateCard({
  debate,
  votes,
}: {
  debate: Debate;
  votes: Record<string, number> | null | undefined;
}) {
  return (
    <div className="rounded-sm border border-accent/20 bg-accent/5 p-5">
      <p className="mb-4 text-pretty font-semibold leading-tight">{debate.title}</p>
      <VoteSplit debate={debate} votes={votes} />
    </div>
  );
}
