import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { driverDetails, teamDetails } from "./entities.server";
import {
  getAlertEvents,
  getEventDetail,
  getEventRail,
  getHubData,
  getSearchEntries,
  getUpcomingEvents,
} from "./hub.server";

const idInput = z.object({ id: z.string().min(1).max(160) });
const hubInput = z.object({ key: z.enum(["f1", "nba", "ufc", "bl1", "pl"]) });

const fetchHub = createServerFn({ method: "GET" })
  .validator(hubInput)
  .handler(({ data }) => getHubData(data.key));
const fetchRail = createServerFn({ method: "GET" }).handler(() => getEventRail());
const fetchAlertEvents = createServerFn({ method: "GET" }).handler(() => getAlertEvents());
const fetchCalendar = createServerFn({ method: "GET" }).handler(() => getUpcomingEvents());
const fetchSearch = createServerFn({ method: "GET" }).handler(() => getSearchEntries());
const fetchEvent = createServerFn({ method: "GET" })
  .validator(idInput)
  .handler(({ data }) => getEventDetail(data.id));
const fetchTeam = createServerFn({ method: "GET" })
  .validator(idInput)
  .handler(({ data }) => teamDetails(data.id));
const fetchDriver = createServerFn({ method: "GET" })
  .validator(idInput)
  .handler(({ data }) => driverDetails(data.id));

const FIVE_MINUTES = 5 * 60_000;

export const hubQuery = (key: z.infer<typeof hubInput>["key"]) =>
  queryOptions({
    queryKey: ["hub", key],
    queryFn: () => fetchHub({ data: { key } }),
    staleTime: FIVE_MINUTES,
  });
export const railQuery = queryOptions({
  queryKey: ["event-rail"],
  queryFn: () => fetchRail(),
  staleTime: 60_000,
  refetchInterval: FIVE_MINUTES,
});
export const alertEventsQuery = queryOptions({
  queryKey: ["alert-events"],
  queryFn: () => fetchAlertEvents(),
  staleTime: 60_000,
  refetchInterval: FIVE_MINUTES,
});
export const calendarQuery = queryOptions({
  queryKey: ["calendar"],
  queryFn: () => fetchCalendar(),
  staleTime: FIVE_MINUTES,
});
export const searchQuery = queryOptions({
  queryKey: ["search-index"],
  queryFn: () => fetchSearch(),
  staleTime: FIVE_MINUTES,
});
export const eventQuery = (id: string) =>
  queryOptions({
    queryKey: ["event", id],
    queryFn: () => fetchEvent({ data: { id } }),
    staleTime: 60_000,
    retry: false,
  });
export const teamQuery = (id: string) =>
  queryOptions({
    queryKey: ["entity", "team", id],
    queryFn: () => fetchTeam({ data: { id } }),
    staleTime: FIVE_MINUTES,
    retry: false,
  });
export const driverQuery = (id: string) =>
  queryOptions({
    queryKey: ["entity", "driver", id],
    queryFn: () => fetchDriver({ data: { id } }),
    staleTime: FIVE_MINUTES,
    retry: false,
  });
