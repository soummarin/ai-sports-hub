import { useQuery } from "@tanstack/react-query";
import { ExternalLink, History } from "lucide-react";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/data-state";
import { EventCard } from "@/components/event-card";
import { clearWatchHistory, useWatchHistory } from "@/hooks/use-watch-history";
import { sportMeta } from "@/lib/sport-meta";
import { railQuery } from "@/lib/sports/sports.functions";

function RecentlyOpened() {
  const entries = useWatchHistory();
  if (!entries.length) return null;
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="mono-label flex items-center gap-2">
          <History className="size-3" aria-hidden /> Recently opened
        </h2>
        <button
          type="button"
          onClick={clearWatchHistory}
          className="text-[11px] text-muted-foreground hover:text-accent"
        >
          Clear
        </button>
      </div>
      <ul className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
        {entries.map((e) => (
          <li key={e.id} className="w-56 flex-none">
            <a
              href={e.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-full items-center justify-between gap-2 rounded-sm border border-border bg-card p-3 text-xs font-semibold hover:border-accent"
            >
              <span>
                <span className="mono-label block">{sportMeta[e.sport].label}</span>
                {e.title}
              </span>
              <ExternalLink className="size-3 shrink-0 text-muted-foreground" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function LiveRail() {
  const rail = useQuery(railQuery);
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="mono-label">Next up & latest results</h2>
        {rail.isPending ? (
          <LoadingBlock label="Loading events" rows={2} />
        ) : rail.isError ? (
          <ErrorBlock message="Events could not be loaded." onRetry={() => rail.refetch()} />
        ) : rail.data.length ? (
          <div
            tabIndex={0}
            role="region"
            aria-label="Upcoming events and latest results"
            className="relative flex gap-3 overflow-x-auto pb-2"
          >
            {rail.data.map((event) => (
              <EventCard key={event.id} event={event} className="w-64 flex-none" />
            ))}
          </div>
        ) : (
          <EmptyBlock>No events are available from the data sources right now.</EmptyBlock>
        )}
      </section>
      <RecentlyOpened />
    </div>
  );
}
