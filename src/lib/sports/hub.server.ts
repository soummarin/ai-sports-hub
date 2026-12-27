import { demoEvents, demoHub, findDemoTeam } from "./demo";
import {
  LEAGUES,
  getLeague,
  leagueEvents,
  teamId,
  type League,
  type LeagueId,
} from "./football.server";
import { driverName, getF1Standings, getLastRace, getRace, getUpcomingRaces } from "./f1.server";
import type { Brief, HubData, SportEvent, StandingsTable } from "./types";

export type HubKey = "f1" | "nba" | "ufc" | LeagueId;

type F1Standings = Awaited<ReturnType<typeof getF1Standings>>;

const settle = async <T>(promise: Promise<T>) => {
  try {
    return { value: await promise, error: null };
  } catch (error) {
    return { value: null, error: error instanceof Error ? error.message : "Unavailable." };
  }
};

export function f1Briefs(standings: F1Standings, lastRace: SportEvent | null): Brief[] {
  const [first, second] = standings.drivers;
  const [team, nextTeam] = standings.constructors;
  const briefs: Brief[] = [];
  if (first && second) {
    const gap = first.points - second.points;
    briefs.push({
      sport: "f1",
      headline: standings.complete
        ? `${driverName(first.Driver)} finished ${standings.season} on top, ${gap} points clear`
        : `${driverName(first.Driver)} leads the championship by ${gap} points`,
      body: `${driverName(first.Driver)} has ${first.points} points and ${first.wins} wins. ${driverName(second.Driver)} is second with ${second.points} points.`,
      source: standings.driversSource,
    });
  }
  if (team && nextTeam) {
    briefs.push({
      sport: "f1",
      headline: `${team.Constructor.name} ${standings.complete ? "took" : "lead"} the constructors' table with ${team.points} points`,
      body: `${nextTeam.Constructor.name} ${standings.complete ? "finished" : "are"} second on ${nextTeam.points} points after ${standings.round} rounds.`,
      source: standings.constructorsSource,
    });
  }
  if (lastRace?.result) {
    briefs.push({
      sport: "f1",
      headline: `${lastRace.title}: ${lastRace.result.replace("Winner: ", "")} won`,
      body: `Latest completed race, held at ${lastRace.venue ?? "an unlisted circuit"}.`,
      source: lastRace.source,
    });
  }
  return briefs;
}

export function leagueBriefs(league: League): Brief[] {
  const [first, second] = league.table;
  if (!first?.played || !second) return [];
  const name = LEAGUES[league.id].name;
  const attack = [...league.table].sort((a, b) => b.goalsFor - a.goalsFor)[0] ?? first;
  const gap = first.points - second.points;
  return [
    {
      sport: "football",
      headline: gap
        ? `${first.name} lead the ${name} by ${gap} ${gap === 1 ? "point" : "points"}`
        : `${first.name} and ${second.name} are level at the top of the ${name}`,
      body: `${first.name} have ${first.points} points from ${first.played} matches. ${second.name} have ${second.points}.`,
      source: league.source,
    },
    {
      sport: "football",
      headline: `${attack.name} have the ${name}'s best attack`,
      body: `${attack.goalsFor} goals in ${attack.played} matches, an average of ${(attack.goalsFor / attack.played).toFixed(1)} per game.`,
      source: league.source,
    },
  ];
}

async function f1Hub(): Promise<HubData> {
  // Standings first: the provider allows only a few requests per second.
  const standings = await settle(getF1Standings());
  const [upcoming, last] = await Promise.all([settle(getUpcomingRaces()), settle(getLastRace())]);
  const tables: StandingsTable[] = [];
  if (standings.value) {
    const s = standings.value;
    tables.push({
      title: "Drivers' championship",
      kind: "driver",
      valueLabel: "Points",
      playedLabel: "Wins",
      detailLabel: "Team",
      rows: s.drivers.map((d, i) => ({
        rank: d.position ?? i + 1,
        name: driverName(d.Driver),
        entityId: d.Driver.driverId,
        detail: d.Constructors.at(-1)?.name ?? "",
        played: d.wins,
        value: d.points,
      })),
      source: s.driversSource,
    });
    if (s.constructors.length) {
      tables.push({
        title: "Constructors' championship",
        kind: "constructor",
        valueLabel: "Points",
        playedLabel: "Wins",
        detailLabel: "",
        rows: s.constructors.map((c, i) => ({
          rank: c.position ?? i + 1,
          name: c.Constructor.name,
          played: c.wins,
          value: c.points,
        })),
        source: s.constructorsSource,
      });
    }
  }
  const lastEvent = last.value?.event ?? null;
  return {
    tables,
    performers: {
      title: "Most wins this season",
      rows: [...(standings.value?.drivers ?? [])]
        .sort((a, b) => b.wins - a.wins)
        .filter((d) => d.wins > 0)
        .slice(0, 6)
        .map((d) => ({
          name: driverName(d.Driver),
          detail: `${d.Constructors.at(-1)?.name ?? ""} · Wins`,
          value: String(d.wins),
          entityId: d.Driver.driverId,
        })),
    },
    upcoming: upcoming.value?.events ?? [],
    recent: lastEvent ? [lastEvent] : [],
    briefs: standings.value ? f1Briefs(standings.value, lastEvent) : [],
    issues: [
      standings.error && `Standings: ${standings.error}`,
      upcoming.error && `Calendar: ${upcoming.error}`,
      upcoming.value?.note,
      last.error && `Latest race: ${last.error}`,
    ].filter((issue): issue is string => Boolean(issue)),
  };
}

async function footballHub(id: LeagueId): Promise<HubData> {
  const { value: league, error } = await settle(getLeague(id));
  if (!league) {
    return {
      tables: [],
      performers: { title: "Top scorers", rows: [] },
      upcoming: [],
      recent: [],
      briefs: [],
      issues: [`${LEAGUES[id].name}: ${error}`],
    };
  }
  const events = leagueEvents(league);
  return {
    tables: [
      {
        title: `${LEAGUES[id].name} table`,
        kind: "team",
        valueLabel: "Points",
        playedLabel: "Played",
        detailLabel: "Goals",
        rows: league.table.map((t) => ({
          rank: t.rank,
          name: t.name,
          entityId: teamId(id, t.name),
          detail: `${t.goalsFor}:${t.goalsAgainst}`,
          played: t.played,
          value: t.points,
        })),
        source: league.source,
      },
    ],
    performers: { title: "Top scorers", rows: league.scorers },
    upcoming: events.upcoming.slice(0, 9),
    recent: events.recent.slice(0, 6),
    briefs: leagueBriefs(league),
    issues: league.source.note ? [league.source.note] : [],
  };
}

export function getHubData(key: HubKey): Promise<HubData> {
  if (key === "f1") return f1Hub();
  if (key === "nba" || key === "ufc") return Promise.resolve(demoHub(key));
  return footballHub(key);
}

/** Every upcoming event with a real date. Sports without a source are listed as issues. */
export async function getUpcomingEvents() {
  const [races, bundesliga, premierLeague] = await Promise.all([
    settle(getUpcomingRaces()),
    settle(getLeague("bl1")),
    settle(getLeague("pl")),
  ]);
  const events: SportEvent[] = [
    ...(races.value?.events ?? []),
    ...[bundesliga.value, premierLeague.value].flatMap((l) => (l ? leagueEvents(l).upcoming : [])),
  ].sort((a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? ""));
  const issues = [
    races.error && `Formula 1: ${races.error}`,
    races.value?.note,
    bundesliga.error && `Bundesliga: ${bundesliga.error}`,
    premierLeague.error && `Premier League: ${premierLeague.error}`,
    premierLeague.value?.source.status === "stale" &&
      "Premier League dates come from a volunteer dataset and may not reflect rescheduled matches.",
    "NBA and UFC schedules are not shown because no free, reliable source is connected.",
  ].filter((issue): issue is string => Boolean(issue));
  return { events, issues };
}

/** The strip at the top of the feed: in play first, then next up, then latest results. */
export async function getEventRail() {
  const [{ events }, last, bundesliga] = await Promise.all([
    getUpcomingEvents(),
    settle(getLastRace()),
    settle(getLeague("bl1")),
  ]);
  const inPlay = events.filter((e) => e.status === "in-play");
  const next = events.filter((e) => e.status === "upcoming");
  const recent = bundesliga.value ? leagueEvents(bundesliga.value).recent : [];
  const nextRace = next.find((e) => e.sport === "f1");
  const picks = [
    ...inPlay,
    ...(nextRace ? [nextRace] : []),
    ...next.filter((e) => e.sport === "football").slice(0, 3),
    ...(last.value ? [last.value.event] : []),
    ...recent.slice(0, 3),
  ];
  return [...new Map(picks.map((e) => [e.id, e])).values()].slice(0, 9);
}

/** Matches in the next 24 hours or being played, used for favorite alerts. */
export async function getAlertEvents(now = Date.now()) {
  const { events } = await getUpcomingEvents();
  return events.filter(
    (e) => e.startsAt && !e.dateOnly && Date.parse(e.startsAt) - now < 24 * 60 * 60_000,
  );
}

export type EventDetail = {
  event: SportEvent;
  classification: {
    position: number;
    name: string;
    entityId: string;
    team: string;
    grid?: number;
    points: number;
  }[];
};

export async function getEventDetail(id: string): Promise<EventDetail | null> {
  if (id.startsWith("demo-")) {
    const event = demoEvents.find((e) => e.id === id);
    return event ? { event, classification: [] } : null;
  }
  const f1 = /^f1-(\d{4})-(\d{1,2})$/.exec(id);
  if (f1) {
    const found = await getRace(Number(f1[1]), Number(f1[2]));
    return found
      ? {
          event: found.event,
          classification: found.race.Results.map((r) => ({
            position: r.position,
            name: driverName(r.Driver),
            entityId: r.Driver.driverId,
            team: r.Constructor.name,
            ...(r.grid === undefined ? {} : { grid: r.grid }),
            points: r.points,
          })),
        }
      : null;
  }
  const leagueId = /^(bl1|pl)-/.exec(id)?.[1] as LeagueId | undefined;
  if (!leagueId) return null;
  const league = await getLeague(leagueId);
  const events = leagueEvents(league);
  const event = [...events.upcoming, ...events.recent].find((e) => e.id === id) ?? null;
  return event ? { event, classification: [] } : null;
}

export type SearchEntry = {
  kind: string;
  sport: SportEvent["sport"];
  name: string;
  detail: string;
  path: string;
};

export async function getSearchEntries(): Promise<SearchEntry[]> {
  const [standings, races, bundesliga, premierLeague] = await Promise.all([
    settle(getF1Standings()),
    settle(getUpcomingRaces()),
    settle(getLeague("bl1")),
    settle(getLeague("pl")),
  ]);
  const drivers = (standings.value?.drivers ?? []).map((d) => ({
    kind: "Driver",
    sport: "f1" as const,
    name: driverName(d.Driver),
    detail: d.Constructors.at(-1)?.name ?? "Formula 1",
    path: `/driver/${d.Driver.driverId}`,
  }));
  const football = [bundesliga.value, premierLeague.value].flatMap((league) =>
    league
      ? [
          ...league.table.map((t) => ({
            kind: "Team",
            sport: "football" as const,
            name: t.name,
            detail: LEAGUES[league.id].name,
            path: `/team/${teamId(league.id, t.name)}`,
          })),
          ...leagueEvents(league).upcoming.map((e) => ({
            kind: "Event",
            sport: "football" as const,
            name: e.title,
            detail: `${e.league} · ${e.startsAt?.slice(0, 10) ?? ""}`,
            path: `/match/${e.id}`,
          })),
        ]
      : [],
  );
  const raceEntries = (races.value?.events ?? []).map((e) => ({
    kind: "Event",
    sport: "f1" as const,
    name: e.title,
    detail: `${e.league} · ${e.startsAt?.slice(0, 10) ?? ""}`,
    path: `/match/${e.id}`,
  }));
  const demo = (demoHub("nba").tables[0]?.rows ?? []).map((row) => ({
    kind: "Team",
    sport: "nba" as const,
    name: row.name,
    detail: "NBA · demo profile",
    path: `/team/${row.entityId}`,
  }));
  return [...drivers, ...football, ...raceEntries, ...demo];
}

export { findDemoTeam };
