import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  LogOut,
  Sparkles,
  Trophy,
  MessageSquare,
  Check,
  Lock,
  Pencil,
  X,
  ArrowUp,
  ArrowDown,
  Camera,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { sportMeta } from "@/lib/sport-meta";
import { FavoritePicker, SyncBadge } from "@/components/favorite-picker";
import { useFavorites } from "@/hooks/use-favorites";
import { computeAchievements, type Achievement } from "@/lib/achievements";
import {
  getActivity,
  getActivityEvents,
  subscribeActivity,
  type ActivitySnapshot,
  type ActivityEvent,
} from "@/lib/activity";
import { AchievementModal } from "@/components/achievement-modal";
import { AvatarUploader, useStoredAvatar } from "@/components/avatar-uploader";
import { AchievementTimeline } from "@/components/achievement-timeline";
import { PromptInspector } from "@/components/prompt-inspector";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Your Profile — Ultimate Fan AI" },
      { name: "description", content: "Your fan DNA, favorites, achievements, and AI activity." },
    ],
  }),
  component: ProfilePage,
});

const VISITS_KEY = "ufa.visits";

function ProfilePage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { list: favorites, sports, toggle, move, syncStatus } = useFavorites();
  const avatar = useStoredAvatar();
  const [editing, setEditing] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [activeBadge, setActiveBadge] = useState<Achievement | null>(null);
  const [visits, setVisits] = useState(1);
  const [activity, setActivity] = useState<ActivitySnapshot>(() => getActivity());
  const [events, setEvents] = useState<ActivityEvent[]>([]);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const prev = Number(window.localStorage.getItem(VISITS_KEY) ?? "0") + 1;
    window.localStorage.setItem(VISITS_KEY, String(prev));
    setVisits(prev);
    setActivity(getActivity());
    setEvents(getActivityEvents());
    return subscribeActivity(() => {
      setActivity(getActivity());
      setEvents(getActivityEvents());
    });
  }, []);

  const achievements = useMemo(
    () =>
      computeAchievements({
        favorites,
        sportsTracked: sports,
        joinedAt: user?.created_at,
        visits,
        activity,
      }),
    [favorites, sports, user?.created_at, visits, activity],
  );

  if (loading || !user) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <p className="mono-label text-muted-foreground">Loading profile…</p>
      </main>
    );
  }

  const initials = (user.email?.[0] ?? "?").toUpperCase();
  const joined = user.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, { month: "short", year: "numeric" })
    : "—";

  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("Could not sign out. Please try again.");
      return;
    }
    navigate({ to: "/" });
  };

  return (
    <main className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6">
      {/* Header */}
      <section className="relative overflow-hidden rounded-md border border-border bg-card p-6 sm:p-8">
        <div className="absolute inset-0 bg-gradient-to-br from-accent/10 via-transparent to-transparent" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setAvatarOpen(true)}
              className="group relative size-16 overflow-hidden rounded-full border border-accent/40 bg-accent/15"
              aria-label="Change avatar"
            >
              {avatar ? (
                <img src={avatar} alt="" className="size-full object-cover" />
              ) : (
                <span className="grid size-full place-items-center text-xl font-bold text-accent">
                  {initials}
                </span>
              )}
              <span className="absolute inset-0 grid place-items-center bg-background/70 opacity-0 transition-opacity group-hover:opacity-100">
                <Camera className="size-4 text-accent" />
              </span>
            </button>
            <div className="space-y-1">
              <p className="mono-label text-accent">Fan profile</p>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {user.email?.split("@")[0] ?? "Fan"}
              </h1>
              <p className="font-mono text-xs text-muted-foreground">
                {user.email} · joined {joined}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAvatarOpen(true)}
              className="inline-flex items-center gap-2 rounded-sm border border-border bg-background px-3 py-2 text-xs font-semibold hover:border-accent/40"
            >
              <Camera className="size-3.5" /> Avatar
            </button>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-2 rounded-sm border border-border bg-background px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <LogOut className="size-3.5" /> Sign out
            </button>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          icon={<Trophy className="size-4 text-accent" />}
          label="Favorites"
          value={favorites.length}
        />
        <StatCard
          icon={<Sparkles className="size-4 text-accent" />}
          label="Sports tracked"
          value={sports.length}
        />
        <StatCard
          icon={<MessageSquare className="size-4 text-accent" />}
          label="AI chats"
          value={activity.chats}
        />
        <StatCard
          icon={<Trophy className="size-4 text-accent" />}
          label="Achievements"
          value={`${unlockedCount}/${achievements.length}`}
        />
      </section>

      {/* Editable favorites — priority order */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
          <div>
            <p className="mono-label">Your battlegrounds · priority order</p>
            <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
              Sports GPT sees them in this order.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <SyncBadge />
            <PromptInspector />
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 py-1 font-mono text-[10px] text-accent hover:border-accent"
            >
              {editing ? (
                <>
                  <X className="size-3" /> DONE
                </>
              ) : (
                <>
                  <Pencil className="size-3" /> EDIT
                </>
              )}
            </button>
          </div>
        </div>

        {/* Priority list with reorder */}
        {favorites.length > 0 && (
          <ol className="space-y-1.5">
            {favorites.map((f, i) => (
              <li
                key={`${f.sport}:${f.name}`}
                className="flex items-center gap-3 rounded-sm border border-border bg-card px-3 py-2"
              >
                <span className="grid size-6 place-items-center rounded-sm bg-accent/15 font-mono text-[10px] font-bold text-accent">
                  {i + 1}
                </span>
                <span className="mono-label">{sportMeta[f.sport].label}</span>
                <span className="text-sm font-medium">{f.name}</span>
                <div className="ml-auto flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    className="rounded-sm border border-border p-1 text-muted-foreground hover:text-accent disabled:opacity-30"
                    aria-label={`Move ${f.name} up`}
                  >
                    <ArrowUp className="size-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, 1)}
                    disabled={i === favorites.length - 1}
                    className="rounded-sm border border-border p-1 text-muted-foreground hover:text-accent disabled:opacity-30"
                    aria-label={`Move ${f.name} down`}
                  >
                    <ArrowDown className="size-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggle(f.sport, f.name)}
                    className="rounded-sm border border-border p-1 text-muted-foreground hover:text-destructive"
                    aria-label={`Remove ${f.name}`}
                  >
                    <X className="size-3" />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}

        {favorites.length === 0 && !editing && syncStatus === "synced" && (
          <div className="rounded-sm border border-dashed border-border bg-card p-8 text-center">
            <p className="text-sm text-muted-foreground">You haven't picked any favorites yet.</p>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="mt-3 inline-block rounded-sm bg-accent px-4 py-2 text-xs font-bold text-accent-foreground hover:opacity-90"
            >
              Pick favorites
            </button>
          </div>
        )}

        {editing && <FavoritePicker />}
      </section>

      {/* Progress timeline */}
      <AchievementTimeline events={events} achievements={achievements} />

      {/* Achievements */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <p className="mono-label">Achievements · {unlockedCount} unlocked</p>
          <span className="font-mono text-[10px] text-muted-foreground">
            {Math.round((unlockedCount / achievements.length) * 100)}% complete
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {achievements.map((a) => (
            <button
              type="button"
              key={a.id}
              onClick={() => setActiveBadge(a)}
              className={`group relative overflow-hidden rounded-sm border p-4 text-left transition-all hover:-translate-y-0.5 hover:border-accent/60 ${
                a.unlocked ? "border-accent/40 bg-card" : "border-border bg-card/40 opacity-80"
              }`}
            >
              {a.unlocked && (
                <div className="absolute inset-0 bg-gradient-to-br from-accent/10 to-transparent" />
              )}
              <div className="relative space-y-2">
                <div className="flex items-start justify-between">
                  <div
                    className={`grid size-9 place-items-center rounded-sm font-mono text-lg ${
                      a.unlocked ? "bg-accent/20 text-accent" : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {a.unlocked ? a.icon : <Lock className="size-3.5" />}
                  </div>
                  {a.unlocked && <Check className="size-3.5 text-accent" />}
                </div>
                <div>
                  <p className="text-sm font-bold leading-tight">{a.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{a.desc}</p>
                </div>
                {a.progress && !a.unlocked && (
                  <div className="space-y-1 pt-1">
                    <div className="h-1 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full bg-accent transition-all"
                        style={{ width: `${(a.progress.current / a.progress.goal) * 100}%` }}
                      />
                    </div>
                    <p className="font-mono text-[9px] text-muted-foreground">
                      {a.progress.current} / {a.progress.goal}
                    </p>
                  </div>
                )}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Quick actions */}
      <section className="space-y-4">
        <p className="mono-label border-b border-border pb-2">Jump back in</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <ActionCard to="/chat" title="Sports GPT" desc="Ask about current data" />
          <ActionCard to="/predictions" title="Predictions" desc="F1 model and community picks" />
          <ActionCard to="/debates" title="Debates" desc="Cast your vote" />
        </div>
      </section>

      {activeBadge && (
        <AchievementModal achievement={activeBadge} onClose={() => setActiveBadge(null)} />
      )}
      {avatarOpen && <AvatarUploader fallback={initials} onClose={() => setAvatarOpen(false)} />}
    </main>
  );
}

function StatCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="rounded-sm border border-border bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="mono-label">{label}</span>
        {icon}
      </div>
      <p className="text-2xl font-bold">{value}</p>
      {hint && <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function ActionCard({ to, title, desc }: { to: string; title: string; desc: string }) {
  return (
    <Link
      to={to}
      className="group rounded-sm border border-border bg-card p-4 transition-colors hover:border-accent/50"
    >
      <p className="text-sm font-bold group-hover:text-accent">{title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{desc}</p>
    </Link>
  );
}
