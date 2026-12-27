import type { SourceInfo } from "./types";

type Entry = { value?: unknown; fetchedAt: number; retryAt: number; pending?: Promise<unknown> };
export type Cached<T> = { value: T; fetchedAt: string; stale: boolean };

const RETRY_AFTER_FAILURE = 60_000;
const cache = new Map<string, Entry>();

export class ProviderError extends Error {}

/**
 * Small in-memory cache. It shares simultaneous requests, serves the previous
 * copy (marked stale) when a provider fails, and backs off after a failure.
 */
export async function cached<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
): Promise<Cached<T>> {
  const entry = cache.get(key) ?? { fetchedAt: 0, retryAt: 0 };
  cache.set(key, entry);
  const now = Date.now();
  const reply = (stale: boolean): Cached<T> => ({
    value: entry.value as T,
    fetchedAt: new Date(entry.fetchedAt).toISOString(),
    stale,
  });

  if (entry.value !== undefined && now - entry.fetchedAt < ttlMs) return reply(false);
  if (now < entry.retryAt) {
    if (entry.value !== undefined) return reply(true);
    throw new ProviderError("The data provider is unavailable. Please try again in a minute.");
  }

  try {
    entry.pending ??= load();
    entry.value = await entry.pending;
    entry.fetchedAt = Date.now();
    return reply(false);
  } catch (error) {
    entry.retryAt = Date.now() + RETRY_AFTER_FAILURE;
    console.error(`[sports] ${key}:`, error instanceof Error ? error.message : error);
    if (entry.value !== undefined) return reply(true);
    throw new ProviderError("The data provider is unavailable right now.");
  } finally {
    entry.pending = undefined;
  }
}

export function clearProviderCache() {
  cache.clear();
}

const CLIENT_NAME = "sports-dashboard/1.0 (non-commercial)";

/** Starts tasks at least `gapMs` apart, for providers that limit requests per second. */
export function createSpacer(gapMs: number) {
  let nextStart = 0;
  return async <T>(task: () => Promise<T>): Promise<T> => {
    const now = Date.now();
    const start = Math.max(now, nextStart);
    nextStart = start + gapMs;
    if (start > now) await new Promise((resolve) => setTimeout(resolve, start - now));
    return task();
  };
}

export async function fetchJson(url: string, headers: Record<string, string> = {}) {
  const response = await fetch(url, {
    // Jolpica refuses requests that carry Node's default client name.
    headers: { accept: "application/json", "user-agent": CLIENT_NAME, ...headers },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new ProviderError(`HTTP ${response.status} from ${new URL(url).host}`);
  return (await response.json()) as unknown;
}

/** Marks a source stale when the cache had to serve an older copy. */
export function describeSource(
  result: Pick<Cached<unknown>, "fetchedAt" | "stale">,
  source: Omit<SourceInfo, "status" | "fetchedAt"> & { status?: SourceInfo["status"] },
): SourceInfo {
  return {
    ...source,
    status: result.stale ? "stale" : (source.status ?? "current"),
    fetchedAt: result.fetchedAt,
    ...(result.stale
      ? { note: "The provider did not respond, so this is the last saved copy." }
      : {}),
  };
}

export const unavailable = (label: string, note: string): SourceInfo => ({
  status: "unavailable",
  label,
  note,
});
