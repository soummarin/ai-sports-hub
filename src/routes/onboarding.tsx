import { createFileRoute, Link } from "@tanstack/react-router";
import { FavoritePicker, SyncBadge } from "@/components/favorite-picker";
import { useFavorites } from "@/hooks/use-favorites";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/onboarding")({
  head: () => ({
    meta: [
      { title: "Pick your favorites — Ultimate Fan AI" },
      { name: "description", content: "Choose the teams, drivers and fighters you follow." },
    ],
  }),
  component: OnboardingPage,
});

function OnboardingPage() {
  const { list } = useFavorites();
  const { user } = useAuth();
  return (
    <main className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6">
      <header className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">Who do you follow?</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Your picks order the feed, mark your teams in the tables and give Sports GPT context.
        </p>
      </header>
      <FavoritePicker />
      <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-4 rounded-sm border border-border bg-elev-1/95 p-4 backdrop-blur">
        <div className="space-y-1">
          <p role="status" className="text-sm font-semibold">
            {list.length} {list.length === 1 ? "favorite" : "favorites"} saved
          </p>
          {user ? (
            <SyncBadge />
          ) : (
            <p className="text-xs text-muted-foreground">
              Saved in this browser. Sign in to keep them across devices.
            </p>
          )}
        </div>
        <Link
          to="/"
          className="rounded-sm bg-accent px-5 py-2 text-sm font-bold text-accent-foreground hover:opacity-90"
        >
          Go to my feed
        </Link>
      </div>
    </main>
  );
}
