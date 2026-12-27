import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { EventTime } from "@/components/event-time";
import { SourceBadge } from "@/components/source-badge";
import { recordWatch } from "@/hooks/use-watch-history";
import type { SportEvent } from "@/lib/sports/types";

export const eventStatus: Record<SportEvent["status"], { label: string; className: string }> = {
  "in-play": { label: "In play", className: "bg-red-600 text-white" },
  upcoming: { label: "Upcoming", className: "bg-secondary text-foreground" },
  finished: { label: "Finished", className: "bg-muted text-muted-foreground" },
  "awaiting-result": { label: "Result pending", className: "bg-muted text-muted-foreground" },
  sample: { label: "Demo", className: "bg-amber-400/15 text-amber-300" },
};

export function OfficialLink({ event, className }: { event: SportEvent; className?: string }) {
  const host = new URL(event.officialUrl).hostname.replace("www.", "");
  return (
    <a
      href={event.officialUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() =>
        recordWatch({
          id: event.id,
          sport: event.sport,
          title: event.title,
          url: event.officialUrl,
        })
      }
      className={
        className ??
        "inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-accent"
      }
    >
      {host} <ExternalLink className="size-3" aria-hidden />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

export function EventCard({ event, className = "" }: { event: SportEvent; className?: string }) {
  const status = eventStatus[event.status];
  return (
    <article
      className={`flex flex-col gap-2 rounded-md border border-border bg-card p-4 transition-colors hover:border-accent/40 ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`px-1.5 py-0.5 font-mono text-[10px] font-bold ${status.className}`}>
          {status.label}
        </span>
        <span className="mono-label truncate">{event.league}</span>
      </div>
      {event.sides ? (
        <div className="space-y-1 text-sm font-semibold">
          {event.sides.map((side, i) => (
            <p key={side} className="flex justify-between gap-3">
              <span className="min-w-0 truncate">{side}</span>
              {event.score && <span className="font-mono">{event.score[i]}</span>}
            </p>
          ))}
        </div>
      ) : (
        <div className="space-y-1">
          <p className="text-sm font-semibold">{event.title}</p>
          {event.result && <p className="text-xs text-accent">{event.result}</p>}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {event.startsAt ? (
          <EventTime iso={event.startsAt} dateOnly={event.dateOnly ?? false} />
        ) : (
          "Not a scheduled event"
        )}
        {event.venue ? ` · ${event.venue}` : ""}
      </p>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-2">
        <Link
          to="/match/$id"
          params={{ id: event.id }}
          className="text-[11px] font-semibold text-accent hover:underline"
        >
          Details<span className="sr-only"> for {event.title}</span>
        </Link>
        <OfficialLink event={event} />
      </div>
      {event.source.status !== "current" && event.source.status !== "demo" && (
        <SourceBadge source={event.source} compact />
      )}
    </article>
  );
}
