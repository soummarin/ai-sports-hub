// Local-storage activity counters + event log powering achievements,
// the progress timeline, and AI personalization.
const EVENT = "ufa:activity-change";
const LOG_KEY = "ufa.activity.log";
const MAX_EVENTS = 80;

export type ActivityKind = "chats" | "predictions" | "fantasy" | "debates";

export type ActivityEvent = {
  id: string;
  kind: ActivityKind;
  label: string;
  ts: number;
};

export type ActivitySnapshot = {
  chats: number;
  predictions: number;
  fantasy: number;
  debates: number;
  visits: number;
};

function readNum(key: string): number {
  if (typeof window === "undefined") return 0;
  return Number(window.localStorage.getItem(key) ?? "0") || 0;
}

export function getActivity(): ActivitySnapshot {
  return {
    chats: readNum("ufa.activity.chats"),
    predictions: readNum("ufa.activity.predictions"),
    fantasy: readNum("ufa.activity.fantasy"),
    debates: readNum("ufa.activity.debates"),
    visits: readNum("ufa.visits"),
  };
}

export function getActivityEvents(): ActivityEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOG_KEY);
    return raw ? (JSON.parse(raw) as ActivityEvent[]) : [];
  } catch {
    return [];
  }
}

function pushEvent(kind: ActivityKind, label: string) {
  if (typeof window === "undefined") return;
  const next: ActivityEvent = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind,
    label,
    ts: Date.now(),
  };
  const cur = getActivityEvents();
  const merged = [next, ...cur].slice(0, MAX_EVENTS);
  window.localStorage.setItem(LOG_KEY, JSON.stringify(merged));
}

export function bumpActivity(kind: ActivityKind, by = 1, label?: string) {
  if (typeof window === "undefined") return;
  const key = `ufa.activity.${kind}`;
  const next = readNum(key) + by;
  window.localStorage.setItem(key, String(next));
  pushEvent(kind, label ?? defaultLabel(kind));
  window.dispatchEvent(new CustomEvent(EVENT));
}

function defaultLabel(kind: ActivityKind): string {
  switch (kind) {
    case "chats":
      return "Sent a message to Sports GPT";
    case "predictions":
      return "Recorded a community pick";
    case "fantasy":
      return "Saved the fantasy squad";
    case "debates":
      return "Cast a debate vote";
  }
}

export function subscribeActivity(handler: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}
