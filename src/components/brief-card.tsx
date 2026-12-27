import { SourceBadge } from "@/components/source-badge";
import { sportMeta } from "@/lib/sport-meta";
import type { Brief } from "@/lib/sports/types";

export function BriefCard({ brief, highlighted = false }: { brief: Brief; highlighted?: boolean }) {
  return (
    <article
      className={`space-y-3 rounded-md border bg-card p-5 ${highlighted ? "border-accent/40" : "border-border"}`}
    >
      <p className="mono-label">
        {sportMeta[brief.sport].label}
        {highlighted && <span className="text-accent"> · For you</span>}
      </p>
      <h3 className="text-pretty text-lg font-semibold leading-snug">{brief.headline}</h3>
      <p className="text-sm text-muted-foreground">{brief.body}</p>
      <SourceBadge source={brief.source} />
    </article>
  );
}
