import { EventTime } from "@/components/event-time";
import type { SourceInfo } from "@/lib/sports/types";

const STYLE: Record<SourceInfo["status"], { label: string; className: string }> = {
  current: { label: "Real data", className: "border-accent/40 text-accent" },
  historical: { label: "Historical", className: "border-sky-400/40 text-sky-300" },
  stale: { label: "Out of date", className: "border-amber-400/50 text-amber-300" },
  demo: { label: "Demo", className: "border-amber-400/50 bg-amber-400/10 text-amber-300" },
  unavailable: { label: "Unavailable", className: "border-destructive/50 text-destructive" },
};

/** Says what kind of data a block shows, where it came from and how fresh it is. */
export function SourceBadge({
  source,
  compact = false,
}: {
  source: SourceInfo;
  compact?: boolean;
}) {
  const style = STYLE[source.status];
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
      <span
        className={`rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${style.className}`}
      >
        {style.label}
      </span>
      {!compact && source.status !== "demo" && (
        <>
          {source.url ? (
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-accent"
            >
              {source.label}
            </a>
          ) : (
            <span>{source.label}</span>
          )}
          {source.coverage && <span>{source.coverage}</span>}
          {source.fetchedAt && (
            <span>
              checked <EventTime iso={source.fetchedAt} />
            </span>
          )}
        </>
      )}
    </span>
  );
}
