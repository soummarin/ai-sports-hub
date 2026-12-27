import { Link } from "@tanstack/react-router";
import { useRankingParticipation } from "@/hooks/use-ranking";
import { bumpActivity } from "@/lib/activity";
import type { Pick } from "@/lib/catalog";

export function CommunityPick({
  pick,
  votes,
}: {
  pick: Pick;
  votes: Record<string, number> | null | undefined;
}) {
  const { user, membership, entries, saveMutation } = useRankingParticipation();
  const saved = entries.data?.some((entry) => entry.catalog_id === pick.id);
  const count = votes?.["agree"] ?? 0;
  const linkClass = "text-xs text-accent underline-offset-2 hover:underline";

  return (
    <article className="flex flex-col gap-3 rounded-sm border border-border bg-card p-5">
      <p className="mono-label">{pick.label} · sample question</p>
      <h3 className="text-sm font-semibold leading-snug">{pick.title}</h3>
      <p className="text-xs text-muted-foreground">
        {votes === null
          ? "Community count unavailable."
          : votes === undefined
            ? "Loading count…"
            : `${count} ${count === 1 ? "member agrees" : "members agree"}`}
      </p>
      <div className="mt-auto">
        {!user ? (
          <Link to="/auth" className={linkClass}>
            Sign in to agree
          </Link>
        ) : membership.isPending ? (
          <p className="text-xs text-muted-foreground">Loading participation…</p>
        ) : membership.isError ? (
          <p role="alert" className="text-xs text-destructive">
            Unable to load participation. Please reload.
          </p>
        ) : !membership.data ? (
          <Link to="/leaderboard" className={linkClass}>
            Join the ranking to agree
          </Link>
        ) : (
          <button
            type="button"
            disabled={saved || entries.isPending || entries.isError || saveMutation.isPending}
            onClick={() =>
              saveMutation.mutate(
                { data: { catalogId: pick.id, choice: "agree" } },
                { onSuccess: () => bumpActivity("predictions") },
              )
            }
            className="rounded-sm border border-accent/40 px-3 py-2 text-xs text-accent disabled:opacity-50"
          >
            {saved ? "Recorded ✓" : saveMutation.isPending ? "Saving…" : "Agree · +1 point"}
          </button>
        )}
        {(saveMutation.isError || entries.isError) && (
          <p role="alert" className="mt-2 text-xs text-destructive">
            Could not save or load your pick. Please try again.
          </p>
        )}
      </div>
    </article>
  );
}
