import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Calendar as CalendarIcon, Search } from "lucide-react";
import { EmptyBlock, ErrorBlock, LoadingBlock, Notices } from "@/components/data-state";
import { EventCard } from "@/components/event-card";
import { textParam } from "@/lib/search-params";
import { sportMeta } from "@/lib/sport-meta";
import { calendarQuery } from "@/lib/sports/sports.functions";
import { SPORTS, type Sport } from "@/lib/sports/types";

const PAGE_SIZE = 30;

export const Route = createFileRoute("/calendar")({
  head: () => ({
    meta: [
      { title: "Calendar — Ultimate Fan AI" },
      {
        name: "description",
        content: "Upcoming Formula 1 races and football fixtures from open data sources.",
      },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { sport?: Sport; q?: string } => {
    const sport = SPORTS.find((s) => s === search["sport"]);
    const q = textParam(search["q"]);
    return { ...(sport ? { sport } : {}), ...(q ? { q } : {}) };
  },
  component: CalendarPage,
});

function CalendarPage() {
  const initial = Route.useSearch();
  const [sport, setSport] = useState<Sport | "all">(initial.sport ?? "all");
  const [q, setQ] = useState(initial.q ?? "");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const calendar = useQuery(calendarQuery);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (calendar.data?.events ?? []).filter(
      (event) =>
        (sport === "all" || event.sport === sport) &&
        `${event.title} ${event.league} ${event.venue ?? ""}`.toLowerCase().includes(term),
    );
  }, [calendar.data, sport, q]);

  const days = useMemo(() => {
    const groups = new Map<string, typeof filtered>();
    for (const event of filtered.slice(0, limit)) {
      const day = new Date(event.startsAt ?? "").toLocaleDateString(undefined, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        ...(event.dateOnly ? { timeZone: "UTC" } : {}),
      });
      groups.set(day, [...(groups.get(day) ?? []), event]);
    }
    return [...groups];
  }, [filtered, limit]);

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:py-10">
      <header className="space-y-2">
        <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-5xl">
          <CalendarIcon className="size-7 text-accent" aria-hidden /> Calendar
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Upcoming races and matches published by the data sources, shown in your own time zone.
        </p>
      </header>

      <section
        aria-label="Filters"
        className="space-y-3 rounded-md border border-border bg-card p-4"
      >
        <div role="group" aria-label="Sport" className="flex flex-wrap gap-2">
          {(["all", ...SPORTS] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={sport === id}
              onClick={() => {
                setSport(id);
                setLimit(PAGE_SIZE);
              }}
              className={`rounded-sm border px-3 py-1.5 text-xs font-semibold transition-colors ${
                sport === id
                  ? "border-accent bg-accent/15 text-accent"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              {id === "all" ? "All" : sportMeta[id].label}
            </button>
          ))}
        </div>
        <label className="block space-y-1 text-xs font-semibold">
          Team, race or league
          <span className="relative block">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full rounded-sm border border-border bg-background py-2 pl-9 pr-3 text-sm font-normal focus:border-accent"
            />
          </span>
        </label>
      </section>

      {calendar.isPending ? (
        <LoadingBlock label="Loading calendar" rows={6} />
      ) : calendar.isError ? (
        <ErrorBlock
          message="The calendar could not be loaded."
          onRetry={() => calendar.refetch()}
        />
      ) : (
        <>
          <Notices items={calendar.data.issues} />
          <p role="status" className="text-xs text-muted-foreground">
            {filtered.length} upcoming {filtered.length === 1 ? "event" : "events"}
          </p>
          {!filtered.length && (
            <EmptyBlock>
              {sport === "nba" || sport === "ufc"
                ? `No ${sportMeta[sport].label} schedule is connected, so no dates are shown.`
                : "No upcoming events match these filters."}
            </EmptyBlock>
          )}
          {days.map(([day, events]) => (
            <section key={day} className="space-y-3">
              <h2 className="border-b border-border pb-2 text-sm font-semibold">{day}</h2>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {events.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            </section>
          ))}
          {filtered.length > limit && (
            <button
              type="button"
              onClick={() => setLimit(limit + PAGE_SIZE)}
              className="w-full rounded-sm border border-border bg-card py-3 text-sm font-semibold hover:border-accent"
            >
              Show more
            </button>
          )}
        </>
      )}
    </main>
  );
}
