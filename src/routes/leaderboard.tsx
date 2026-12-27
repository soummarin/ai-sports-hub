import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Trophy } from "lucide-react";
import { useRankingParticipation } from "@/hooks/use-ranking";
import { getRanking } from "@/lib/ranking.functions";
import { supabase } from "@/integrations/supabase/client";

const sports = [
  { id: "all", label: "Global" },
  { id: "football", label: "Football" },
  { id: "f1", label: "Formula 1" },
  { id: "nba", label: "NBA" },
  { id: "ufc", label: "UFC" },
] as const;
export const Route = createFileRoute("/leaderboard")({
  validateSearch: (search: Record<string, unknown>): { sport?: string; page?: number } => ({
    ...(typeof search["sport"] === "string" ? { sport: search["sport"] } : {}),
    ...(typeof search["page"] === "number" ? { page: search["page"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Community Ranking — Ultimate Fan AI" },
      {
        name: "description",
        content:
          "Real member participation rankings by sport, from unique recorded predictions and debate votes.",
      },
      { property: "og:title", content: "Community Ranking — Ultimate Fan AI" },
      {
        property: "og:description",
        content: "One point per unique recorded prediction or debate vote. No invented accuracy.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LeaderboardPage,
});
function LeaderboardPage() {
  const search = Route.useSearch();
  const sport = sports.find((s) => s.id === search.sport)?.id ?? "all";
  const page = Math.max(1, Math.min(100000, Math.floor(search.page ?? 1) || 1));
  const { user, loading, membership, joinMutation } = useRankingParticipation();
  const fetchRanking = useServerFn(getRanking);
  const client = useQueryClient();
  const ranking = useQuery({
    queryKey: ["ranking", user?.id, sport, page],
    queryFn: () => fetchRanking({ data: { sport, page } }),
    enabled: !!user && !!membership.data,
  });
  useEffect(() => {
    if (!user || !membership.data) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(
        () => client.invalidateQueries({ queryKey: ["ranking", user.id, sport] }),
        150,
      );
    };
    const channel = supabase
      .channel(`ranking-${sport}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "ranking_scores", filter: `sport=eq.${sport}` },
        refresh,
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "ranking_scores", filter: `sport=eq.${sport}` },
        refresh,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") refresh();
      });
    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [user, membership.data, sport, client]);
  const me = ranking.data?.me;
  return (
    <main className="mx-auto max-w-5xl space-y-7 px-4 py-8 sm:px-6">
      <header className="space-y-3">
        <p className="mono-label text-accent">COMMUNITY · PARTICIPATION</p>
        <h1 className="flex items-center gap-3 text-3xl font-bold sm:text-5xl">
          <Trophy className="size-7 text-accent" />
          Leaderboard
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          One point per unique recorded prediction or debate vote. Points measure taking part, not
          being right.
        </p>
      </header>
      {loading ? (
        <p>Loading account…</p>
      ) : !user ? (
        <section className="rounded-md border border-border bg-card p-6">
          <p className="mb-3">
            The community ranking is visible to signed-in, enrolled members only.
          </p>
          <Link to="/auth" className="text-accent">
            Sign in to view the ranking
          </Link>
        </section>
      ) : membership.isPending ? (
        <p>Loading membership…</p>
      ) : membership.isError ? (
        <p role="alert">Unable to load membership. Please reload.</p>
      ) : !membership.data ? (
        <section className="space-y-3 rounded-md border border-accent/40 bg-card p-6">
          <h2 className="text-xl font-bold">Join the community ranking</h2>
          <p className="text-sm text-muted-foreground">
            Your generated fan alias and participation counts will be visible to other enrolled
            members. Your email and individual choices stay private. Earlier activity is not
            imported.
          </p>
          <button
            disabled={joinMutation.isPending}
            onClick={() => joinMutation.mutate({})}
            className="rounded-sm bg-accent px-4 py-2 font-semibold text-accent-foreground"
          >
            {joinMutation.isPending ? "Joining…" : "Join community ranking"}
          </button>
          {joinMutation.isError && <p role="alert">Could not join. Please try again.</p>}
        </section>
      ) : (
        <>
          <section className="space-y-4 rounded-md border border-accent/40 bg-accent/5 p-5">
            <h2 className="mono-label text-accent">Your stats</h2>
            <p className="break-all text-xs text-muted-foreground">{membership.data.handle}</p>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label="Rank" value={me?.rank ? `#${me.rank}` : "Unranked"} />
              <Stat label="Points" value={me?.score ?? 0} />
              <Stat label="Picks recorded" value={me?.predictions ?? 0} />
              <Stat label="Debate votes" value={me?.debates ?? 0} />
            </div>
            <div className="flex gap-4 text-xs text-accent">
              <Link to="/predictions">Record picks</Link>
              <Link to="/debates">Vote in debates</Link>
            </div>
          </section>
          <nav aria-label="Ranking sports" className="flex flex-wrap gap-2">
            {sports.map((s) => (
              <Link
                key={s.id}
                to="/leaderboard"
                search={{ sport: s.id, page: 1 }}
                aria-current={sport === s.id ? "page" : undefined}
                className={`rounded-sm border px-3 py-2 text-xs ${sport === s.id ? "border-accent bg-accent/15 text-accent" : "border-border text-muted-foreground"}`}
              >
                {s.label}
              </Link>
            ))}
          </nav>
          {ranking.isPending ? (
            <p>Loading ranking…</p>
          ) : ranking.isError ? (
            <section role="alert">
              <p>Unable to load the ranking.</p>
              <button onClick={() => ranking.refetch()} className="text-accent">
                Retry ranking
              </button>
            </section>
          ) : (
            <section className="overflow-x-auto rounded-md border border-border bg-card">
              <table className="w-full text-sm">
                <caption className="p-4 text-left text-xs text-muted-foreground">
                  {ranking.data.total} active members · updates automatically · equal scores share a
                  rank
                </caption>
                <thead className="bg-secondary/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="p-3 text-left">Rank</th>
                    <th className="p-3 text-left">Fan</th>
                    <th className="p-3 text-right">Points</th>
                    <th className="hidden p-3 text-right sm:table-cell">Predictions</th>
                    <th className="hidden p-3 text-right sm:table-cell">Votes</th>
                  </tr>
                </thead>
                <tbody>
                  {ranking.data.items.map((r) => (
                    <tr
                      key={r.handle}
                      className={`border-t border-border ${r.isMe ? "bg-accent/10" : ""}`}
                    >
                      <td className="p-3">#{r.rank}</td>
                      <td className="max-w-40 truncate p-3 font-mono text-xs" title={r.handle}>
                        {r.isMe ? "You" : r.handle}
                      </td>
                      <td className="p-3 text-right font-bold text-accent">{r.score}</td>
                      <td className="hidden p-3 text-right sm:table-cell">{r.predictions}</td>
                      <td className="hidden p-3 text-right sm:table-cell">{r.debates}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!ranking.data.items.length && (
                <p className="p-6 text-sm text-muted-foreground">
                  {ranking.data.total
                    ? "No members on this page."
                    : "No recorded participation for this sport yet. Be the first to participate."}
                </p>
              )}
            </section>
          )}
          <nav aria-label="Ranking pages" className="flex items-center justify-between text-sm">
            {page > 1 ? (
              <Link to="/leaderboard" search={{ sport, page: page - 1 }} className="text-accent">
                Previous page
              </Link>
            ) : (
              <span />
            )}
            <span>Page {page}</span>
            {page * 20 < (ranking.data?.total ?? 0) ? (
              <Link to="/leaderboard" search={{ sport, page: page + 1 }} className="text-accent">
                Next page
              </Link>
            ) : (
              <span />
            )}
          </nav>
        </>
      )}
    </main>
  );
}
function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
    </div>
  );
}
