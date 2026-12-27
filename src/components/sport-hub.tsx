import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Calendar, Star, TrendingUp, Trophy } from "lucide-react";
import { BriefCard } from "@/components/brief-card";
import { EmptyBlock, ErrorBlock, LoadingBlock, Notices } from "@/components/data-state";
import { EventCard } from "@/components/event-card";
import { SourceBadge } from "@/components/source-badge";
import { useFavorites } from "@/hooks/use-favorites";
import { isFavoriteName } from "@/lib/sports/names";
import { hubQuery } from "@/lib/sports/sports.functions";
import type { Sport, StandingsTable } from "@/lib/sports/types";

type HubKey = Parameters<typeof hubQuery>[0];
type Props = {
  sport: Sport;
  title: string;
  kicker: string;
  image: string;
  lead: string;
  /** Data sets to switch between; the first is shown initially. */
  hubs: { key: HubKey; label: string }[];
};

function EntityLink({
  kind,
  id,
  name,
}: {
  kind: StandingsTable["kind"];
  id?: string;
  name: string;
}) {
  const className = "underline-offset-4 hover:text-accent hover:underline";
  if (!id) return <>{name}</>;
  return kind === "driver" ? (
    <Link to="/driver/$id" params={{ id }} className={className}>
      {name}
    </Link>
  ) : (
    <Link to="/team/$id" params={{ id }} className={className}>
      {name}
    </Link>
  );
}

function Table({ table, sport }: { table: StandingsTable; sport: Sport }) {
  const { list } = useFavorites();
  const hasNumbers = Boolean(table.valueLabel);
  return (
    <section className="rounded-md border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <h2 className="mono-label flex items-center gap-2">
          <Trophy className="size-3.5 text-accent" aria-hidden /> {table.title}
        </h2>
        <SourceBadge source={table.source} />
      </div>
      <div className="overflow-x-auto">
        <table className="mt-3 w-full text-sm">
          <caption className="sr-only">
            {table.title}, {table.source.label} {table.source.coverage}
          </caption>
          <thead className="text-[11px] text-muted-foreground">
            <tr>
              <th scope="col" className="py-2 pr-2 text-left font-medium">
                <span aria-hidden>#</span>
                <span className="sr-only">Rank</span>
              </th>
              <th scope="col" className="py-2 text-left font-medium">
                Name
              </th>
              {table.detailLabel && (
                <th scope="col" className="hidden py-2 text-right font-medium sm:table-cell">
                  {table.detailLabel}
                </th>
              )}
              {hasNumbers && (
                <>
                  <th scope="col" className="py-2 pl-3 text-right font-medium">
                    {table.playedLabel}
                  </th>
                  <th scope="col" className="py-2 pl-3 text-right font-medium">
                    {table.valueLabel}
                  </th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={`${row.rank}-${row.name}`} className="border-t border-border/60">
                <td className="py-2 pr-2 text-muted-foreground">{row.rank}</td>
                <td className="py-2 font-medium">
                  <EntityLink
                    kind={table.kind}
                    name={row.name}
                    {...(row.entityId ? { id: row.entityId } : {})}
                  />
                  {isFavoriteName(list, sport, row.name) && (
                    <Star
                      aria-label="In your favorites"
                      className="ml-2 inline size-3 fill-accent text-accent"
                    />
                  )}
                </td>
                {table.detailLabel && (
                  <td className="hidden py-2 text-right text-muted-foreground sm:table-cell">
                    {row.detail}
                  </td>
                )}
                {hasNumbers && (
                  <>
                    <td className="py-2 pl-3 text-right text-muted-foreground">{row.played}</td>
                    <td className="py-2 pl-3 text-right font-bold">{row.value}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.source.note && (
        <p className="mt-3 text-xs text-muted-foreground">{table.source.note}</p>
      )}
    </section>
  );
}

export function SportHub({ sport, title, kicker, image, lead, hubs }: Props) {
  const [key, setKey] = useState<HubKey>(hubs[0]!.key);
  const hub = useQuery(hubQuery(key));
  const data = hub.data;

  return (
    <main className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 lg:py-10">
      {/* The image sits behind the text, so the panel grows with it on small screens. */}
      <section className="scan-effect relative flex min-h-64 flex-col justify-end overflow-hidden rounded-md border border-border bg-card lg:min-h-[26rem]">
        <img
          src={image}
          alt=""
          className="absolute inset-0 size-full object-cover opacity-50"
          width={1920}
          height={900}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
        <div className="relative z-10 p-6 sm:p-10">
          <p className="mono-label text-accent">{kicker}</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight sm:text-6xl">{title}</h1>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">{lead}</p>
          <Link
            to="/chat"
            className="mt-4 inline-flex items-center gap-2 text-sm font-semibold hover:text-accent"
          >
            Ask Sports GPT <ArrowRight className="size-3.5 text-accent" aria-hidden />
          </Link>
        </div>
      </section>

      {hubs.length > 1 && (
        <div role="group" aria-label="League" className="flex flex-wrap gap-2">
          {hubs.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={key === option.key}
              onClick={() => setKey(option.key)}
              className={`rounded-sm border px-4 py-2 text-sm font-semibold transition-colors ${
                key === option.key
                  ? "border-accent bg-accent/15 text-accent"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      {hub.isPending ? (
        <LoadingBlock label={`Loading ${title} data`} rows={8} />
      ) : hub.isError ? (
        <ErrorBlock message={`${title} data could not be loaded.`} onRetry={() => hub.refetch()} />
      ) : data ? (
        <>
          <Notices
            items={data.issues.filter((i) => !data.tables.some((t) => t.source.note === i))}
          />
          <div className="grid items-start gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              {data.tables.map((table) => (
                <Table key={table.title} table={table} sport={sport} />
              ))}
              {!data.tables.length && (
                <ErrorBlock
                  message="Standings are unavailable. No placeholder numbers are shown in their place."
                  onRetry={() => hub.refetch()}
                />
              )}
            </div>
            {data.performers.rows.length > 0 && (
              <section className="rounded-md border border-border bg-card p-5">
                <h2 className="mono-label flex items-center gap-2 border-b border-border pb-3">
                  <TrendingUp className="size-3.5 text-accent" aria-hidden />{" "}
                  {data.performers.title}
                </h2>
                <ul className="mt-3 space-y-3">
                  {data.performers.rows.map((p) => (
                    <li key={p.name} className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          <EntityLink
                            kind="driver"
                            name={p.name}
                            {...(p.entityId ? { id: p.entityId } : {})}
                          />
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{p.detail}</p>
                      </div>
                      <span className="rounded-sm bg-accent/10 px-2 py-1 font-mono text-xs font-bold text-accent">
                        {p.value}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {data.recent.length > 0 && (
            <section className="space-y-4">
              <h2 className="mono-label border-b border-border pb-2">Latest results</h2>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {data.recent.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            </section>
          )}

          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h2 className="mono-label flex items-center gap-2">
                <Calendar className="size-3.5 text-accent" aria-hidden />
                {data.upcoming[0]?.status === "sample" ? "Sample matchups" : "Upcoming"}
              </h2>
              <Link
                to="/calendar"
                search={{ sport }}
                className="text-xs text-accent hover:underline"
              >
                Full calendar
              </Link>
            </div>
            {data.upcoming.length ? (
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {data.upcoming.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            ) : (
              <EmptyBlock>No upcoming events are published by the data source.</EmptyBlock>
            )}
          </section>

          {data.briefs.length > 0 && (
            <section className="space-y-4">
              <h2 className="mono-label border-b border-border pb-2">Data briefs</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {data.briefs.map((brief) => (
                  <BriefCard key={brief.headline} brief={brief} />
                ))}
              </div>
            </section>
          )}
        </>
      ) : null}

      {sport === "f1" && (
        <Link
          to="/predictions"
          className="flex items-center justify-between rounded-md border border-accent/30 bg-accent/5 p-5 text-sm font-semibold hover:border-accent"
        >
          See the F1 podium model and how it scored on unseen races
          <ArrowRight className="size-4 text-accent" aria-hidden />
        </Link>
      )}
    </main>
  );
}
