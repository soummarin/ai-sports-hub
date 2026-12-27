import { createFileRoute, Link } from "@tanstack/react-router";
import { DebateCard } from "@/components/debate-card";
import { useVotes } from "@/hooks/use-votes";
import { debates } from "@/lib/catalog";
import { sportMeta } from "@/lib/sport-meta";

export const Route = createFileRoute("/debates/")({ component: DebatesPage });

function DebatesPage() {
  const votesFor = useVotes();
  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
      <header className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">Debates</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Read an AI-written case for each side, then vote. Percentages are real votes from enrolled
          members.
        </p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        {debates.map((debate) => (
          <Link
            key={debate.id}
            to="/debates/$id"
            params={{ id: debate.slug }}
            className="space-y-2 rounded-sm transition-transform hover:-translate-y-0.5"
          >
            <span className="mono-label">{sportMeta[debate.sport].label}</span>
            <DebateCard debate={debate} votes={votesFor(debate.id)} />
          </Link>
        ))}
      </div>
    </main>
  );
}
