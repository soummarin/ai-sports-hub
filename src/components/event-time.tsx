import { useEffect, useState } from "react";
import { formatEventDate } from "@/lib/sports/dates";

/** Renders UTC first, matching the server, then switches to the visitor's own time zone. */
export function EventTime({ iso, dateOnly = false }: { iso: string; dateOnly?: boolean }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <time dateTime={dateOnly ? iso.slice(0, 10) : iso}>
      {mounted ? formatEventDate(iso, dateOnly) : formatEventDate(iso, dateOnly, "en-GB", "UTC")}
    </time>
  );
}
