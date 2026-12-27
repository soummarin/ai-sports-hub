/** European football seasons are named after the year they start in. */
export function footballSeason(now: Date) {
  return now.getUTCFullYear() - (now.getUTCMonth() < 6 ? 1 : 0);
}

/** Convert a wall-clock time in a named zone to a UTC ISO string. */
export function zonedTimeToIso(date: string, time: string, timeZone: string) {
  const asUtc = Date.parse(`${date}T${time}:00Z`);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(asUtc));
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  const shown = Date.parse(
    `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}:00Z`,
  );
  return new Date(asUtc - (shown - asUtc)).toISOString();
}

/** Visitor's own time zone, with the zone named so times are unambiguous. */
export function formatEventDate(iso: string, dateOnly = false, locale?: string, timeZone?: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Date to be confirmed";
  return dateOnly
    ? date.toLocaleDateString(locale, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : date.toLocaleString(locale, {
        ...(timeZone ? { timeZone } : {}),
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZoneName: "short",
      });
}
