import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { useFavorites } from "@/hooks/use-favorites";
import { computeAchievements } from "@/lib/achievements";
import { getActivity, subscribeActivity } from "@/lib/activity";

const SEEN_KEY = "ufa.achievements.seen";

function readSeen(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(SEEN_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function writeSeen(set: Set<string>) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SEEN_KEY, JSON.stringify([...set]));
}

/** Mounted once at the root — watches achievement state and fires a toast on every new unlock. */
export function AchievementToaster() {
  const { user } = useAuth();
  const { list, sports } = useFavorites();
  const initialized = useRef(false);

  useEffect(() => {
    const check = () => {
      const achievements = computeAchievements({
        favorites: list,
        sportsTracked: sports,
        joinedAt: user?.created_at,
        visits: Number(window.localStorage.getItem("ufa.visits") ?? "1") || 1,
        activity: getActivity(),
      });

      const seen = readSeen();
      const unlocked = achievements.filter((a) => a.unlocked);

      // First run: silently seed seen with already-unlocked, no spam.
      if (!initialized.current) {
        initialized.current = true;
        unlocked.forEach((a) => seen.add(a.id));
        writeSeen(seen);
        return;
      }

      const fresh = unlocked.filter((a) => !seen.has(a.id));
      if (fresh.length === 0) return;

      fresh.forEach((a) => {
        seen.add(a.id);
        toast.success(`Achievement unlocked · ${a.title}`, {
          description: a.detail,
          duration: 6000,
          icon: a.icon,
        });
      });
      writeSeen(seen);
    };

    check();
    return subscribeActivity(check);
  }, [list, sports, user?.created_at]);

  return null;
}
