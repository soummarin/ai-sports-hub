import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search as SearchIcon } from "lucide-react";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/data-state";
import { debates, picks } from "@/lib/catalog";
import { textParam } from "@/lib/search-params";
import { sportMeta } from "@/lib/sport-meta";
import { slugify } from "@/lib/sports/names";
import { searchQuery } from "@/lib/sports/sports.functions";

export const Route = createFileRoute("/search")({
  head: () => ({
    meta: [
      { title: "Search — Ultimate Fan AI" },
      { name: "description", content: "Find drivers, teams, upcoming events and debates." },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { q?: string } => {
    const q = textParam(search["q"]);
    return q ? { q } : {};
  },
  component: SearchPage,
});

const LOCAL_ENTRIES = [
  ...debates.map((d) => ({
    kind: "Debate",
    sport: d.sport,
    name: d.title,
    detail: "Community debate",
    path: `/debates/${d.slug}`,
  })),
  ...picks.map((p) => ({
    kind: "Community pick",
    sport: p.sport,
    name: p.title,
    detail: "Sample question",
    path: "/predictions",
  })),
];
const MAX_RESULTS = 40;

function SearchPage() {
  const initial = Route.useSearch();
  const [q, setQ] = useState(initial.q ?? "");
  const index = useQuery(searchQuery);

  const { groups, total } = useMemo(() => {
    // Slugs make "Muller" find "Müller".
    const term = slugify(q);
    if (!term) return { groups: [], total: 0 };
    const matches = [...(index.data ?? []), ...LOCAL_ENTRIES].filter((entry) =>
      slugify(`${entry.name} ${entry.detail}`).includes(term),
    );
    const byKind = new Map<string, typeof matches>();
    for (const entry of matches.slice(0, MAX_RESULTS))
      byKind.set(entry.kind, [...(byKind.get(entry.kind) ?? []), entry]);
    return { groups: [...byKind], total: matches.length };
  }, [q, index.data]);

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:py-10">
      <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Search</h1>
      <label className="block space-y-2 text-sm font-semibold">
        Drivers, teams, events and debates
        <span className="relative block">
          <SearchIcon
            className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            type="search"
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Verstappen, Arsenal, Freiburg…"
            className="w-full rounded-md border border-border bg-card py-3.5 pl-12 pr-4 text-base font-normal focus:border-accent"
          />
        </span>
      </label>

      {index.isPending && q && <LoadingBlock label="Loading search" rows={3} />}
      {index.isError && (
        <ErrorBlock
          message="Teams, drivers and events could not be loaded. Only debates and picks are searchable."
          onRetry={() => index.refetch()}
        />
      )}
      {q.trim() && !index.isPending && (
        <p role="status" className="text-xs text-muted-foreground">
          {total} {total === 1 ? "result" : "results"}
          {total > MAX_RESULTS && `, showing the first ${MAX_RESULTS}`}
        </p>
      )}
      {q.trim() && !index.isPending && total === 0 && (
        <EmptyBlock>Nothing matches “{q}”.</EmptyBlock>
      )}

      {groups.map(([kind, entries]) => (
        <section key={kind}>
          <h2 className="mono-label border-b border-border pb-2">{kind}</h2>
          <ul className="mt-3 space-y-2">
            {entries.map((entry) => (
              <li key={`${entry.path}-${entry.name}`}>
                <Link
                  to={entry.path}
                  className="block rounded-md border border-border bg-card p-3 transition-colors hover:border-accent/50"
                >
                  <span className="block truncate text-sm font-semibold">{entry.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {sportMeta[entry.sport].label} · {entry.detail}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
