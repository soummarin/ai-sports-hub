/**
 * In-memory limits, enough for a single-instance portfolio deployment. Counters
 * reset on restart and are not shared between instances.
 */
const WINDOW_MS = 10 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
export const GUEST_LIMIT = 8;
export const MEMBER_LIMIT = 30;
const MAX_TRACKED_CALLERS = 5_000;

export type LimitResult = { ok: true } | { ok: false; retryAfter: number; message: string };

export function createRateLimiter(dailyLimit: () => number) {
  const callers = new Map<string, number[]>();
  let day = { start: 0, count: 0 };

  return function check(caller: string, limit: number, now = Date.now()): LimitResult {
    if (now - day.start >= DAY_MS) day = { start: now, count: 0 };
    // The shared cap holds even if someone finds a way to look like many callers.
    if (day.count >= dailyLimit()) {
      return {
        ok: false,
        retryAfter: Math.ceil((day.start + DAY_MS - now) / 1000),
        message: "This demo has used its AI allowance for today. Please come back tomorrow.",
      };
    }
    const recent = (callers.get(caller) ?? []).filter((time) => now - time < WINDOW_MS);
    if (recent.length >= limit) {
      const retryAfter = Math.ceil(((recent[0] ?? now) + WINDOW_MS - now) / 1000);
      return {
        ok: false,
        retryAfter,
        message: `You have reached the limit of ${limit} AI requests per 10 minutes. Try again in ${Math.ceil(retryAfter / 60)} min.`,
      };
    }
    // Re-inserting keeps the map ordered by last use, so the oldest is dropped first.
    callers.delete(caller);
    callers.set(caller, [...recent, now]);
    if (callers.size > MAX_TRACKED_CALLERS) {
      const oldest = callers.keys().next().value;
      if (oldest !== undefined) callers.delete(oldest);
    }
    day.count += 1;
    return { ok: true };
  };
}

export const checkAiLimit = createRateLimiter(() => {
  const configured = Number(process.env["AI_DAILY_LIMIT"]);
  return Number.isFinite(configured) && configured >= 0 && process.env["AI_DAILY_LIMIT"]
    ? configured
    : 300;
});
