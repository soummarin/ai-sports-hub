import { z } from "zod";
import {
  cached,
  createSpacer,
  describeSource,
  fetchJson,
  unavailable,
  type Cached,
} from "./provider.server";
import type { SourceInfo, SportEvent } from "./types";

const BASE = "https://api.jolpi.ca/ergast/f1";
const MINUTE = 60_000;
// Jolpica allows four requests per second.
const spaced = createSpacer(300);
const RACE_LENGTH = 3 * 60 * MINUTE;
export const F1_SOURCE = { label: "Jolpica F1", url: "https://github.com/jolpica/jolpica-f1" };

const number = z.coerce.number().finite();
const driver = z.object({
  driverId: z.string(),
  givenName: z.string(),
  familyName: z.string(),
  nationality: z.string().optional(),
  permanentNumber: z.string().optional(),
  dateOfBirth: z.string().optional(),
});
const constructor = z.object({ constructorId: z.string(), name: z.string() });
const race = z.object({
  season: z.string(),
  round: number,
  raceName: z.string(),
  date: z.string(),
  time: z.string().optional(),
  Circuit: z.object({
    circuitName: z.string(),
    Location: z.object({ locality: z.string(), country: z.string() }),
  }),
});
const raceResult = z.object({
  position: number,
  points: number,
  status: z.string(),
  grid: number.optional(),
  Driver: driver,
  Constructor: constructor,
});
const raceWithResults = race.extend({ Results: z.array(raceResult) });

const standingsBody = <T extends z.ZodRawShape>(shape: T) =>
  z.object({
    MRData: z.object({
      StandingsTable: z.object({
        StandingsLists: z.array(z.object({ season: z.string(), round: number, ...shape })),
      }),
    }),
  });
const driverStandingsBody = standingsBody({
  DriverStandings: z.array(
    z.object({
      position: number.optional(),
      points: number,
      wins: number,
      Driver: driver,
      Constructors: z.array(constructor),
    }),
  ),
});
const constructorStandingsBody = standingsBody({
  ConstructorStandings: z.array(
    z.object({
      position: number.optional(),
      points: number,
      wins: number,
      Constructor: constructor,
    }),
  ),
});
const racesBody = z.object({ MRData: z.object({ RaceTable: z.object({ Races: z.array(race) }) }) });
const resultsBody = z.object({
  MRData: z.object({ RaceTable: z.object({ Races: z.array(raceWithResults) }) }),
});

export type F1Race = z.infer<typeof race>;
export type F1RaceWithResults = z.infer<typeof raceWithResults>;
export const driverName = (d: z.infer<typeof driver>) => `${d.givenName} ${d.familyName}`;

const get = <T>(path: string, ttl: number, schema: z.ZodType<T, z.ZodTypeDef, unknown>) =>
  cached(`f1:${path}`, ttl, async () =>
    schema.parse(await spaced(() => fetchJson(`${BASE}/${path}`))),
  );

const schedule = (season: number) => get(`${season}.json`, 6 * 60 * MINUTE, racesBody);

export function raceStart(r: Pick<F1Race, "date" | "time">) {
  return r.time ? `${r.date}T${r.time}` : `${r.date}T00:00:00Z`;
}

export function toRaceEvent(
  r: F1Race,
  source: SourceInfo,
  now: number,
  winner?: string,
): SportEvent {
  const start = Date.parse(raceStart(r));
  // Without a start time, a race counts as upcoming until its day is over.
  const end = r.time ? start + RACE_LENGTH : start + 24 * 60 * MINUTE;
  const status = winner
    ? "finished"
    : now < (r.time ? start : end)
      ? "upcoming"
      : now < end
        ? "in-play"
        : "awaiting-result";
  return {
    id: `f1-${r.season}-${r.round}`,
    sport: "f1",
    league: `Formula 1 ${r.season} · Round ${r.round}`,
    title: r.raceName,
    startsAt: new Date(start).toISOString(),
    ...(r.time ? {} : { dateOnly: true }),
    venue: `${r.Circuit.circuitName}, ${r.Circuit.Location.country}`,
    status,
    ...(winner ? { result: `Winner: ${winner}` } : {}),
    source,
    officialUrl: `https://www.formula1.com/en/racing/${r.season}`,
  };
}

/** Championship tables for this year, or last year's until the season starts. */
export async function getF1Standings(now = new Date()) {
  const year = now.getUTCFullYear();
  let drivers = await get(`${year}/driverstandings.json`, 30 * MINUTE, driverStandingsBody);
  let season = year;
  if (!drivers.value.MRData.StandingsTable.StandingsLists.length) {
    season = year - 1;
    drivers = await get(`${season}/driverstandings.json`, 30 * MINUTE, driverStandingsBody);
  }
  const list = drivers.value.MRData.StandingsTable.StandingsLists[0];
  const calendar = await schedule(season).catch(() => null);
  const totalRounds = calendar?.value.MRData.RaceTable.Races.at(-1)?.round;
  const complete = season < year || (list !== undefined && list.round === totalRounds);
  const source = (result: Cached<unknown>, round?: number) =>
    describeSource(result, {
      ...F1_SOURCE,
      status: season < year ? "historical" : "current",
      coverage: complete ? `${season} final standings` : `${season}, after round ${round ?? "?"}`,
    });

  const constructors = await get(
    `${season}/constructorstandings.json`,
    30 * MINUTE,
    constructorStandingsBody,
  ).catch(() => null);
  const constructorList = constructors?.value.MRData.StandingsTable.StandingsLists[0];
  return {
    season,
    complete,
    round: list?.round ?? 0,
    drivers: list?.DriverStandings ?? [],
    driversSource: source(drivers, list?.round),
    constructors: constructorList?.ConstructorStandings ?? [],
    constructorsSource: constructors
      ? source(constructors, constructorList?.round)
      : unavailable(F1_SOURCE.label, "Constructor standings could not be loaded."),
  };
}

/** Races still to come, looking into next season once this one has finished. */
export async function getUpcomingRaces(now = new Date()) {
  const year = now.getUTCFullYear();
  for (const season of [year, year + 1]) {
    const result = await schedule(season);
    const source = describeSource(result, { ...F1_SOURCE, coverage: `${season} calendar` });
    const events = result.value.MRData.RaceTable.Races.map((r) =>
      toRaceEvent(r, source, now.getTime()),
    ).filter((e) => e.status === "upcoming" || e.status === "in-play");
    if (events.length) return { events, note: null };
  }
  return {
    events: [],
    note: `The ${year} Formula 1 season is over and the ${year + 1} calendar has not been published by the data source yet.`,
  };
}

function resultEvent(result: Cached<z.infer<typeof resultsBody>>) {
  const found = result.value.MRData.RaceTable.Races[0];
  if (!found) return null;
  const winner = found.Results.find((r) => r.position === 1);
  const source = describeSource(result, { ...F1_SOURCE, coverage: `${found.season} results` });
  return {
    race: found,
    event: toRaceEvent(found, source, Date.now(), winner && driverName(winner.Driver)),
  };
}

export const getLastRace = async () =>
  resultEvent(await get("current/last/results.json", 30 * MINUTE, resultsBody));

export async function getRace(season: number, round: number, now = new Date()) {
  const withResults = resultEvent(
    await get(`${season}/${round}/results.json`, 30 * MINUTE, resultsBody),
  );
  if (withResults) return withResults;
  const calendar = await schedule(season);
  const found = calendar.value.MRData.RaceTable.Races.find((r) => r.round === round);
  if (!found) return null;
  const source = describeSource(calendar, { ...F1_SOURCE, coverage: `${season} calendar` });
  return { race: { ...found, Results: [] }, event: toRaceEvent(found, source, now.getTime()) };
}

export async function getDriver(id: string) {
  if (!/^[a-z0-9_]{2,60}$/i.test(id)) return null;
  const profile = await get(
    `drivers/${id}.json`,
    24 * 60 * MINUTE,
    z.object({ MRData: z.object({ DriverTable: z.object({ Drivers: z.array(driver) }) }) }),
  );
  const found = profile.value.MRData.DriverTable.Drivers[0];
  if (!found) return null;
  const [standings, results] = await Promise.all([
    getF1Standings().catch(() => null),
    get(`current/drivers/${id}/results.json`, 30 * MINUTE, resultsBody).catch(() => null),
  ]);
  return {
    driver: found,
    standing: standings?.drivers.find((d) => d.Driver.driverId === id),
    season: standings?.season,
    races: results?.value.MRData.RaceTable.Races ?? [],
    source: describeSource(results ?? profile, {
      ...F1_SOURCE,
      ...(standings ? { coverage: standings.driversSource.coverage ?? "" } : {}),
    }),
  };
}
