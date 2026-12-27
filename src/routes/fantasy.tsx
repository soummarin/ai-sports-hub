import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Shield, Users } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { getFantasyDraft, saveFantasyDraft } from "@/lib/fantasy.functions";
import { bumpActivity } from "@/lib/activity";
import { fantasyDraftSchema, type FantasyDraft, type FantasyPlayer } from "@/lib/fantasy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/fantasy")({
  head: () => ({
    meta: [
      { title: "Fantasy Draft — Ultimate Fan AI" },
      {
        name: "description",
        content:
          "Save your private Football Fantasy squad and captain. Draft planning only, without invented points.",
      },
      { property: "og:title", content: "Fantasy Draft — Ultimate Fan AI" },
      {
        property: "og:description",
        content: "Your private squad and captain, saved between visits.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FantasyPage,
});

function FantasyPage() {
  const { user, loading } = useAuth();
  const fetchDraft = useServerFn(getFantasyDraft);
  const draft = useQuery({
    queryKey: ["fantasy-draft", user?.id],
    queryFn: () => fetchDraft(),
    enabled: !!user,
  });
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <header className="space-y-3">
        <p className="mono-label text-accent">FANTASY · FOOTBALL</p>
        <h1 className="flex items-center gap-3 text-3xl font-bold sm:text-5xl">
          <Users className="size-7 shrink-0 text-accent" />
          Fantasy Draft
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Plan your squad and choose a captain. Your draft is private and saved to your account.
          There is no live scoring, official league entry or points.
        </p>
      </header>
      <div className="flex items-start gap-3 rounded-md border border-accent/30 bg-accent/5 p-4 text-sm">
        <Shield className="size-5 shrink-0 text-accent" />
        <p>
          Planning mode · Add up to 15 players by name. Names are your selections, not a verified
          current player list. This does not submit a team to Fantasy Premier League.
        </p>
      </div>
      {loading ? (
        <p>Loading account…</p>
      ) : !user ? (
        <section className="space-y-3 rounded-md border border-border bg-card p-6">
          <h2 className="text-xl font-bold">Your private Fantasy squad</h2>
          <Link to="/auth" className="text-accent">
            Sign in to save your Fantasy draft
          </Link>
        </section>
      ) : draft.isPending ? (
        <p>Loading draft…</p>
      ) : draft.isError ? (
        <section role="alert">
          <p>Unable to load your draft. Your saved team has not been changed.</p>
          <Button onClick={() => draft.refetch()}>Retry draft</Button>
        </section>
      ) : (
        <DraftEditor
          key={user.id}
          initial={draft.data ?? { name: "", roster: [], captainId: null }}
          userId={user.id}
        />
      )}
    </main>
  );
}

function DraftEditor({ initial, userId }: { initial: FantasyDraft; userId: string }) {
  const [draft, setDraft] = useState<FantasyDraft>(initial);
  const [name, setName] = useState("");
  const [position, setPosition] = useState<FantasyPlayer["position"]>("MID");
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const client = useQueryClient();
  const save = useServerFn(saveFantasyDraft);
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: () => {
      setDirty(false);
      bumpActivity("fantasy");
      client.invalidateQueries({ queryKey: ["fantasy-draft", userId] });
    },
  });
  const change = (next: FantasyDraft) => {
    setDraft(next);
    setDirty(true);
    setError("");
    mutation.reset();
  };
  const add = () => {
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 60)
      return setError("Enter a player name between 2 and 60 characters.");
    if (draft.roster.some((p) => p.name.toLowerCase() === trimmed.toLowerCase()))
      return setError("This player is already in your squad.");
    if (draft.roster.length >= 15) return setError("Your draft can hold up to 15 players.");
    const player = { id: crypto.randomUUID(), name: trimmed, position };
    change({
      ...draft,
      roster: [...draft.roster, player],
      captainId: draft.captainId ?? player.id,
    });
    setName("");
  };
  const remove = (id: string) => {
    const roster = draft.roster.filter((p) => p.id !== id);
    change({
      ...draft,
      roster,
      captainId: draft.captainId === id ? (roster[0]?.id ?? null) : draft.captainId,
    });
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <section className="space-y-5 rounded-md border border-border bg-card p-5">
        <div className="space-y-2">
          <label htmlFor="squad-name" className="text-sm font-semibold">
            Squad name
          </label>
          <Input
            id="squad-name"
            maxLength={60}
            value={draft.name}
            disabled={mutation.isPending}
            onChange={(e) => change({ ...draft, name: e.target.value })}
            placeholder="Name your squad"
          />
        </div>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <div className="space-y-2">
            <label htmlFor="player-name" className="text-sm font-semibold">
              Player name
            </label>
            <Input
              id="player-name"
              maxLength={60}
              value={name}
              disabled={mutation.isPending}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter a player name"
            />
          </div>
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1 space-y-2">
              <label id="position-label" className="text-sm font-semibold">
                Position
              </label>
              <Select
                value={position}
                onValueChange={(value) => {
                  if (value === "GK" || value === "DEF" || value === "MID" || value === "FWD")
                    setPosition(value);
                }}
                disabled={mutation.isPending}
              >
                <SelectTrigger aria-labelledby="position-label">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="GK">Goalkeeper</SelectItem>
                  <SelectItem value="DEF">Defender</SelectItem>
                  <SelectItem value="MID">Midfielder</SelectItem>
                  <SelectItem value="FWD">Forward</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" disabled={mutation.isPending || draft.roster.length >= 15}>
              Add player
            </Button>
          </div>
        </form>
        <h2 className="text-lg font-bold">Your squad · {draft.roster.length}/15</h2>
        {!draft.roster.length && (
          <p className="text-sm text-muted-foreground">
            No players yet. Add your first selection above.
          </p>
        )}
        <ul className="space-y-2">
          {draft.roster.map((p) => (
            <li
              key={p.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-sm border border-border p-3"
            >
              <div className="min-w-0">
                <p className="break-words font-semibold">
                  {p.name}
                  {draft.captainId === p.id && (
                    <span className="ml-2 text-xs text-accent">Captain</span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">{p.position}</p>
              </div>
              <div className="flex flex-col gap-1 sm:flex-row">
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={`Make ${p.name} captain`}
                  disabled={mutation.isPending || draft.captainId === p.id}
                  onClick={() => change({ ...draft, captainId: p.id })}
                >
                  Captain
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove ${p.name}`}
                  disabled={mutation.isPending}
                  onClick={() => remove(p.id)}
                >
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          The first player is captain by default. Removing your captain assigns the first remaining
          player. Save changes before leaving.
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {mutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            Could not save. Your edits are still here; please try again.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            disabled={mutation.isPending}
            onClick={() => {
              const parsed = fantasyDraftSchema.safeParse(draft);
              if (!parsed.success) {
                setError(parsed.error.issues[0]?.message ?? "Check your draft.");
                return;
              }
              setError("");
              mutation.mutate({ data: parsed.data });
            }}
          >
            {mutation.isPending ? "Saving…" : "Save draft"}
          </Button>
          <p role="status" className="text-sm text-muted-foreground">
            {dirty ? "Unsaved changes" : mutation.isSuccess ? "Draft saved" : "Ready to edit"}
          </p>
        </div>
      </section>
      <aside className="h-fit space-y-4 rounded-md border border-border bg-card p-5">
        <h2 className="text-lg font-bold">Points & history</h2>
        <p className="text-sm text-muted-foreground">
          Not active yet. No results, points or captain multiplier are being calculated.
        </p>
        <p className="text-sm text-muted-foreground">
          This Fantasy draft does not award community leaderboard points.
        </p>
        <Link to="/football" className="block text-sm text-accent">
          Explore Football
        </Link>
      </aside>
    </div>
  );
}
