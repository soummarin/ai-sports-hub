import { useEffect, useState } from "react";
import type { Sport } from "@/lib/sports/types";

const KEY = "ufa:watch-history";
const MAX = 8;
const CHANGE = "ufa:watch-history-change";
// Only official pages are recorded; this also drops links saved by older versions.
const OFFICIAL = /(^|\.)(formula1|bundesliga|premierleague|nba|ufc)\.com$/;

export type WatchEntry = { id: string; sport: Sport; title: string; url: string; at: number };

function read(): WatchEntry[] {
  try {
    const entries = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Partial<WatchEntry>[];
    return entries.filter(
      (e): e is WatchEntry => Boolean(e.title && e.url) && OFFICIAL.test(new URL(e.url!).hostname),
    );
  } catch {
    return [];
  }
}

function write(entries: WatchEntry[]) {
  localStorage.setItem(KEY, JSON.stringify(entries));
  window.dispatchEvent(new Event(CHANGE));
}

export function recordWatch(entry: Omit<WatchEntry, "at">) {
  write([{ ...entry, at: Date.now() }, ...read().filter((e) => e.id !== entry.id)].slice(0, MAX));
}

export const clearWatchHistory = () => write([]);

export function useWatchHistory() {
  const [entries, setEntries] = useState<WatchEntry[]>([]);
  useEffect(() => {
    const refresh = () => setEntries(read());
    refresh();
    window.addEventListener(CHANGE, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(CHANGE, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return entries;
}
