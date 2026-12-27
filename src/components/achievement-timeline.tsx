import { useMemo, useState } from "react";
import { MessageSquare, Target, Trophy, Swords, Clock } from "lucide-react";
import type { ActivityEvent, ActivityKind } from "@/lib/activity";
import type { Achievement } from "@/lib/achievements";

const ICONS: Record<ActivityKind, React.ReactNode> = {
  chats: <MessageSquare className="size-3.5" />,
  predictions: <Target className="size-3.5" />,
  fantasy: <Trophy className="size-3.5" />,
  debates: <Swords className="size-3.5" />,
};

// Maps each badge to the activity kinds that move its progress.
const BADGE_KINDS: Record<string, ActivityKind[]> = {
  "first-question": ["chats"],
  chatterbox: ["chats"],
  prophet: ["predictions"],
  "fantasy-gm": ["fantasy"],
  debater: ["debates"],
};

const LABELS: Record<ActivityKind, string> = {
  chats: "AI chat",
  predictions: "Prediction",
  fantasy: "Fantasy",
  debates: "Debate",
};

export function AchievementTimeline({
  events,
  achievements,
}: {
  events: ActivityEvent[];
  achievements: Achievement[];
}) {
  const [filter, setFilter] = useState<ActivityKind | "all">("all");

  const filtered = useMemo(
    () => (filter === "all" ? events : events.filter((e) => e.kind === filter)),
    [events, filter],
  );

  const tracked = achievements.filter((a) => BADGE_KINDS[a.id]);

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <div>
          <p className="mono-label">Progress timeline · last {events.length} events</p>
          <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
            Actions counted towards badges, kept in this browser.
          </p>
        </div>
        <div className="flex gap-1">
          {(["all", "chats", "predictions", "fantasy", "debates"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={filter === k}
              onClick={() => setFilter(k)}
              className={`rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase ${
                filter === k
                  ? "border-accent bg-accent/15 text-accent"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {k === "all" ? "ALL" : k}
            </button>
          ))}
        </div>
      </div>

      {/* Per-badge contribution */}
      {tracked.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {tracked.map((a) => {
            const kinds = BADGE_KINDS[a.id] ?? [];
            const contrib = events.filter((e) => kinds.includes(e.kind)).length;
            const pct = a.progress
              ? Math.min(100, (a.progress.current / a.progress.goal) * 100)
              : a.unlocked
                ? 100
                : 0;
            return (
              <div key={a.id} className="rounded-sm border border-border bg-card p-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold">{a.title}</p>
                  <span className="font-mono text-[10px] text-accent">
                    {a.progress
                      ? `${a.progress.current}/${a.progress.goal}`
                      : a.unlocked
                        ? "DONE"
                        : ""}
                  </span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-secondary">
                  <div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                  Fed by {kinds.map((k) => LABELS[k]).join(", ")} · {contrib} recent events
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Event list */}
      {filtered.length === 0 ? (
        <div className="rounded-sm border border-dashed border-border bg-card p-6 text-center font-mono text-[11px] text-muted-foreground">
          No tracked events yet. Ask Sports GPT something, record a pick, or vote in a debate.
        </div>
      ) : (
        <ol className="space-y-1.5">
          {filtered.slice(0, 30).map((e) => (
            <li
              key={e.id}
              className="flex items-center gap-3 rounded-sm border border-border bg-card px-3 py-2"
            >
              <span className="grid size-7 place-items-center rounded-sm bg-accent/15 text-accent">
                {ICONS[e.kind]}
              </span>
              <div className="flex-1">
                <p className="text-xs font-medium">{e.label}</p>
                <p className="font-mono text-[10px] text-muted-foreground">{LABELS[e.kind]}</p>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
                <Clock className="size-3" />
                {formatRel(e.ts)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function formatRel(ts: number): string {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}
