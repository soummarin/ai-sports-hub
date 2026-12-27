import type { SportEvent } from "./sports/types";
import { isFavoriteName } from "./sports/names";
import type { Favorite } from "./favorites";

export type AlertStatus = "live" | "upcoming";

/** Every race involves every driver, so any Formula 1 favorite counts. */
export function involvesFavorite(favorites: Favorite[], event: SportEvent) {
  return event.sport === "f1"
    ? favorites.some((f) => f.sport === "f1")
    : isFavoriteName(favorites, event.sport, ...(event.sides ?? []));
}

export function alertStatus(event: SportEvent, now: number): AlertStatus | null {
  if (event.status === "in-play") return "live";
  if (event.status !== "upcoming" || !event.startsAt || event.dateOnly) return null;
  return Date.parse(event.startsAt) - now <= 24 * 60 * 60_000 ? "upcoming" : null;
}

/** Stable identity: one alert per event and stage, however often it is checked. */
export const alertKey = (eventId: string, status: AlertStatus) => `${eventId}:${status}`;
