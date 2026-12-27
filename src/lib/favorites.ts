import { SPORTS, type Sport } from "./sports/types";

export type Favorite = { sport: Sport; name: string };
export type CloudFavorites = { items: Favorite[]; updatedAt: string | null };
/** Per-account copy in this browser. `base` is the cloud version it was edited from. */
export type FavoritesCache = { items: Favorite[]; base: string | null; dirty: boolean };

const GUEST_KEY = "ufa.favorites.v2";
const LEGACY_GUEST_KEY = "ufa.favorites";
export const storageKey = (userId: string | null) =>
  userId ? `ufa.favorites.user.${userId}` : GUEST_KEY;

/** Drops anything malformed or repeated, whatever its origin. */
export function cleanFavorites(input: unknown): Favorite[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  return input
    .flatMap((item: unknown) => {
      const { sport, name } = (item ?? {}) as Partial<Favorite>;
      const trimmed = typeof name === "string" ? name.trim().slice(0, 60) : "";
      if (!SPORTS.includes(sport as Sport) || !trimmed) return [];
      const key = `${sport}:${trimmed}`;
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ sport: sport as Sport, name: trimmed }];
    })
    .slice(0, 200);
}

/**
 * Decides what a signed-in account should show after its cloud copy has loaded:
 * unsent edits win if the cloud has not moved on, an account that never saved
 * anything adopts the guest picks, and otherwise the cloud copy wins.
 */
export function reconcileFavorites(input: {
  cloud: CloudFavorites;
  cache: FavoritesCache | null;
  guest: Favorite[];
}): { items: Favorite[]; save: boolean } {
  const { cloud, cache, guest } = input;
  if (cache?.dirty && cache.base === cloud.updatedAt) return { items: cache.items, save: true };
  if (cloud.updatedAt === null && guest.length) return { items: guest, save: true };
  return { items: cloud.items, save: false };
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function parse(raw: string | null): unknown {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function readGuest(store: Store): Favorite[] {
  const current = store.getItem(GUEST_KEY);
  if (current) return cleanFavorites(parse(current));
  const legacy = parse(store.getItem(LEGACY_GUEST_KEY));
  if (!legacy || typeof legacy !== "object") return [];
  return cleanFavorites(
    Object.entries(legacy)
      .filter(([, picked]) => picked)
      .map(([key]) => {
        const [sport, ...name] = key.split(":");
        return { sport, name: name.join(":") };
      }),
  );
}

export function writeGuest(store: Store, items: Favorite[]) {
  store.setItem(GUEST_KEY, JSON.stringify(items));
  store.removeItem(LEGACY_GUEST_KEY);
}

export function clearGuest(store: Store) {
  store.removeItem(GUEST_KEY);
  store.removeItem(LEGACY_GUEST_KEY);
}

export function readCache(store: Store, userId: string): FavoritesCache | null {
  const value = parse(store.getItem(storageKey(userId))) as Partial<FavoritesCache> | null;
  if (!value || !Array.isArray(value.items)) return null;
  return {
    items: cleanFavorites(value.items),
    base: typeof value.base === "string" ? value.base : null,
    dirty: value.dirty === true,
  };
}

export function writeCache(store: Store, userId: string, cache: FavoritesCache) {
  store.setItem(storageKey(userId), JSON.stringify(cache));
}
