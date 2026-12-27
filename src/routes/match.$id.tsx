import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { AiOutput, AiUnavailableNotice, useAiAvailable } from "@/components/ai-output";
import { EntityRouteError } from "@/components/entity-profile";
import { eventStatus, OfficialLink } from "@/components/event-card";
import { EventTime } from "@/components/event-time";
import { SourceBadge } from "@/components/source-badge";
import { useAiText } from "@/hooks/use-ai-text";
import { eventQuery } from "@/lib/sports/sports.functions";

export const Route = createFileRoute("/match/$id")({
  loader: async ({ context, params }) => {
    const detail = await context.queryClient.fetchQuery(eventQuery(params.id));
    if (!detail) throw notFound();
    return detail;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.event.title ?? "Event"} — Ultimate Fan AI` },
      { name: "description", content: loaderData?.event.league ?? "Event details" },
    ],
  }),
  errorComponent: EntityRouteError,
  component: MatchPage,
});

function MatchPage() {
  const { event, classification } = Route.useLoaderData();
  const ai = useAiText();
  const aiAvailable = useAiAvailable();
  const status = eventStatus[event.status];
  const isSample = event.status === "sample";
  const prompt =
    event.status === "finished"
      ? "Recap this event from the verified data: the result, what stands out, and what it means for the table."
      : "Preview this event from the verified data: how both sides or the leading drivers are doing, and what to watch. Give no invented line-ups, injuries or odds.";

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6">
      <Link
        to="/calendar"
        className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-accent"
      >
        <ArrowLeft className="size-3" aria-hidden /> Calendar
      </Link>

      <header className="space-y-5 rounded-md border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`px-2 py-0.5 font-mono text-[11px] font-bold ${status.className}`}>
            {status.label}
          </span>
          <span className="mono-label">{event.league}</span>
        </div>
        <h1 className={event.sides ? "sr-only" : "text-3xl font-bold sm:text-4xl"}>
          {event.title}
        </h1>
        {event.sides && (
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
            <p className="min-w-0 break-words text-right text-lg font-bold sm:text-2xl">
              {event.sides[0]}
            </p>
            <p className="font-mono text-2xl font-bold sm:text-4xl">
              {event.score ? event.score.join(" : ") : "vs"}
            </p>
            <p className="min-w-0 break-words text-lg font-bold sm:text-2xl">{event.sides[1]}</p>
          </div>
        )}
        {event.result && <p className="font-semibold text-accent">{event.result}</p>}
        <p className="text-sm text-muted-foreground">
          {event.startsAt ? (
            <EventTime iso={event.startsAt} dateOnly={event.dateOnly ?? false} />
          ) : (
            "Sample matchup, not a scheduled event"
          )}
          {event.venue ? ` · ${event.venue}` : ""}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <SourceBadge source={event.source} />
          <OfficialLink event={event} />
        </div>
        {event.source.note && <p className="text-xs text-muted-foreground">{event.source.note}</p>}
      </header>

      {classification.length > 0 && (
        <section className="overflow-x-auto rounded-md border border-border bg-card p-5">
          <h2 className="mono-label">Classification</h2>
          <table className="mt-3 w-full text-sm">
            <caption className="sr-only">Race classification</caption>
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 text-left font-medium">
                  Pos
                </th>
                <th scope="col" className="py-2 text-left font-medium">
                  Driver
                </th>
                <th scope="col" className="hidden py-2 text-left font-medium sm:table-cell">
                  Team
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Grid
                </th>
                <th scope="col" className="py-2 pl-3 text-right font-medium">
                  Points
                </th>
              </tr>
            </thead>
            <tbody>
              {classification.map((c) => (
                <tr key={c.entityId} className="border-t border-border/60">
                  <td className="py-2 text-muted-foreground">{c.position}</td>
                  <td className="py-2 font-medium">
                    <Link
                      to="/driver/$id"
                      params={{ id: c.entityId }}
                      className="hover:text-accent hover:underline"
                    >
                      {c.name}
                    </Link>
                  </td>
                  <td className="hidden py-2 text-muted-foreground sm:table-cell">{c.team}</td>
                  <td className="py-2 text-right text-muted-foreground">
                    {c.grid === 0 ? "Pit" : (c.grid ?? "")}
                  </td>
                  <td className="py-2 pl-3 text-right font-bold">{c.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <h2 className="mono-label">{event.status === "finished" ? "AI recap" : "AI preview"}</h2>
          {!isSample && (
            <button
              type="button"
              onClick={() => ai.generate(prompt, { type: "event", id: event.id })}
              disabled={ai.streaming || !aiAvailable}
              className="rounded-sm border border-accent bg-accent/10 px-4 py-2 text-xs font-semibold text-accent hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-50"
            >
              {ai.streaming ? "Generating…" : ai.text ? "Generate again" : "Generate"}
            </button>
          )}
        </div>
        <AiUnavailableNotice />
        {isSample ? (
          <p className="text-sm text-muted-foreground">
            AI commentary is turned off for sample matchups, because there is no real event behind
            them.
          </p>
        ) : (
          <AiOutput
            {...ai}
            placeholder="The model will be given this event and the current standings."
          />
        )}
      </section>
    </main>
  );
}
