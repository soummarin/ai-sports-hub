import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import {
  clearGuest,
  readCache,
  readGuest,
  reconcileFavorites,
  storageKey,
  writeCache,
  writeGuest,
  type Favorite,
} from "@/lib/favorites";
import { getFavorites, saveFavorites } from "@/lib/favorites.functions";
import type { Sport } from "@/lib/sports/types";

export type { Favorite } from "@/lib/favorites";
export type SyncStatus = "local" | "loading" | "syncing" | "synced" | "load-error" | "save-error";

type FavoritesState = {
  list: Favorite[];
  sports: Sport[];
  syncStatus: SyncStatus;
  has: (sport: Sport, name: string) => boolean;
  toggle: (sport: Sport, name: string) => void;
  move: (index: number, direction: -1 | 1) => void;
  retry: () => void;
};
const FavoritesContext = createContext<FavoritesState | null>(null);
const SAVE_DELAY = 500;

/** Single owner of favorites, so one change makes one request however many cards read it. */
export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;
  const [list, setList] = useState<Favorite[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("loading");
  const [attempt, setAttempt] = useState(0);
  // Latest values for callbacks that outlive a render.
  const current = useRef({ userId, list, base: null as string | null, revision: 0 });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const saving = useRef<Promise<void>>(Promise.resolve());

  const show = useCallback((items: Favorite[]) => {
    current.current.list = items;
    setList(items);
  }, []);

  const save = useCallback((owner: string) => {
    const state = current.current;
    const { revision } = state;
    const isLatest = () => state.userId === owner && state.revision === revision;
    setSyncStatus("syncing");
    // Saves run one after another so an older list can never land last.
    saving.current = saving.current.then(async () => {
      if (!isLatest()) return;
      try {
        const { updatedAt } = await saveFavorites({ data: { items: state.list } });
        if (state.userId !== owner) return;
        state.base = updatedAt;
        const latest = isLatest();
        writeCache(localStorage, owner, { items: state.list, base: updatedAt, dirty: !latest });
        if (latest) setSyncStatus("synced");
      } catch {
        if (isLatest()) setSyncStatus("save-error");
      }
    });
  }, []);

  useEffect(() => {
    clearTimeout(timer.current);
    const state = current.current;
    state.userId = userId;
    state.base = null;
    state.revision += 1;
    if (authLoading) return;

    if (!userId) {
      show(readGuest(localStorage));
      setSyncStatus("local");
      return;
    }

    const cache = readCache(localStorage, userId);
    show(cache?.items ?? []);
    setSyncStatus("loading");
    let cancelled = false;
    getFavorites()
      .then((cloud) => {
        if (cancelled) return;
        const result = reconcileFavorites({ cloud, cache, guest: readGuest(localStorage) });
        // Guest picks belong to whoever signed in; leaving them would hand them to the next person.
        clearGuest(localStorage);
        state.base = cloud.updatedAt;
        show(result.items);
        writeCache(localStorage, userId, {
          items: result.items,
          base: cloud.updatedAt,
          dirty: result.save,
        });
        if (result.save) save(userId);
        else setSyncStatus("synced");
      })
      .catch(() => {
        // Nothing may be saved until the real list is known, or it could be overwritten.
        if (!cancelled) setSyncStatus("load-error");
      });
    return () => {
      cancelled = true;
    };
  }, [userId, authLoading, attempt, save, show]);

  // Follow changes made in another tab.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      const owner = current.current.userId;
      if (event.key !== storageKey(owner)) return;
      if (!owner) return show(readGuest(localStorage));
      const cache = readCache(localStorage, owner);
      if (!cache) return;
      show(cache.items);
      current.current.base = cache.base;
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [show]);

  const update = useCallback(
    (change: (items: Favorite[]) => Favorite[]) => {
      const state = current.current;
      if (state.userId && (syncStatus === "loading" || syncStatus === "load-error")) {
        toast.error("Your saved favorites have not loaded yet, so they can't be changed.");
        return;
      }
      const next = change(state.list);
      if (next === state.list) return;
      show(next);
      if (!state.userId) return writeGuest(localStorage, next);
      const owner = state.userId;
      state.revision += 1;
      writeCache(localStorage, owner, { items: next, base: state.base, dirty: true });
      setSyncStatus("syncing");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => save(owner), SAVE_DELAY);
    },
    [save, show, syncStatus],
  );

  const value = useMemo<FavoritesState>(
    () => ({
      list,
      sports: [...new Set(list.map((f) => f.sport))],
      syncStatus,
      has: (sport, name) => list.some((f) => f.sport === sport && f.name === name),
      toggle: (sport, name) =>
        update((items) => {
          const rest = items.filter((f) => f.sport !== sport || f.name !== name);
          return rest.length < items.length ? rest : [...items, { sport, name }];
        }),
      move: (index, direction) =>
        update((items) => {
          const next = [...items];
          const [moved] = next.splice(index, 1);
          const target = index + direction;
          if (!moved || target < 0 || target >= items.length) return items;
          next.splice(target, 0, moved);
          return next;
        }),
      retry: () => {
        if (syncStatus === "save-error" && userId) save(userId);
        else setAttempt((n) => n + 1);
      },
    }),
    [list, save, syncStatus, update, userId],
  );
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const value = useContext(FavoritesContext);
  if (!value) throw new Error("useFavorites must be used inside FavoritesProvider");
  return value;
}
