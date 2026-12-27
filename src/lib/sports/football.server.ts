import { z } from "zod";
import { footballSeason, zonedTimeToIso } from "./dates";
import { slugify } from "./names";
import { cached, describeSource, fetchJson, type Cached } from "./provider.server";
import type { Performer, SourceInfo, SportEvent } from "./types";

export const LEAGUES = {
  bl1: { name: "Bundesliga", officialUrl: "https://www.bundesliga.com/en/bundesliga/matchday" },
  pl: { name: "Premier League", officialUrl: "https://www.premierleague.com/matches" },
} as const;
export type LeagueId = keyof typeof LEAGUES;

export type Match = {
  id: string;
  home: string;
  away: string;
  startsAt: string;
  dateOnly?: boolean;
  venue?: string;
  finished: boolean;
  score?: [number, number];
};
export type TableRow = {
  rank: number;
  name: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
};
export type League = {
  id: LeagueId;
  season: number;
  table: TableRow[];
  matches: Match[];
  scorers: Performer[];
  source: SourceInfo;
};
type LeagueData = Pick<League, "table" | "matches" | "scorers">;

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MATCH_LENGTH = 135 * MINUTE;
const seasonName = (season: number) => `${season}/${String(season + 1).slice(2)}`;

/** Three points for a win, then goal difference, then goals scored. */
export function computeTable(matches: Match[]): TableRow[] {
  const rows = new Map<string, TableRow>();
  const row = (name: string) => {
    const existing = rows.get(name);
    if (existing) return existing;
    const created: TableRow = {
      rank: 0,
      name,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
    };
    rows.set(name, created);
    return created;
  };
  for (const match of matches) {
    const sides = [row(match.home), row(match.away)] as const;
    if (!match.finished || !match.score) continue;
    for (const [index, side] of sides.entries()) {
      const scored = match.score[index as 0 | 1];
      const conceded = match.score[index === 0 ? 1 : 0];
      side.played += 1;
      side.goalsFor += scored;
      side.goalsAgainst += conceded;
      if (scored > conceded) side.won += 1;
      else if (scored === conceded) side.drawn += 1;
      else side.lost += 1;
      side.points = side.won * 3 + side.drawn;
    }
  }
  return [...rows.values()]
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) ||
        b.goalsFor - a.goalsFor ||
        a.name.localeCompare(b.name),
    )
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

// --- OpenLigaDB: Bundesliga, no key needed ----------------------------------

const ligaTeam = z.object({ teamName: z.string() });
const ligaMatches = z.array(
  z.object({
    matchID: z.number(),
    matchDateTimeUTC: z.string(),
    team1: ligaTeam,
    team2: ligaTeam,
    matchIsFinished: z.boolean(),
    matchResults: z.array(
      z.object({ resultTypeID: z.number(), pointsTeam1: z.number(), pointsTeam2: z.number() }),
    ),
    goals: z
      .array(z.object({ scoreTeam1: z.number(), scoreTeam2: z.number() }).partial())
      .nullish(),
    location: z.object({ locationStadium: z.string().nullish() }).nullish(),
  }),
);
const ligaTable = z.array(
  z.object({
    teamName: z.string(),
    points: z.number(),
    matches: z.number(),
    won: z.number(),
    draw: z.number(),
    lost: z.number(),
    goals: z.number(),
    opponentGoals: z.number(),
  }),
);
const ligaScorers = z.array(
  z.object({ goalGetterName: z.string().nullable(), goalCount: z.number() }),
);

export function parseLigaMatches(input: unknown): Match[] {
  return ligaMatches.parse(input).map((m) => {
    // Result type 2 is the score after 90 minutes.
    const final = m.matchResults.find((r) => r.resultTypeID === 2);
    const latest = m.goals?.at(-1);
    const score: [number, number] | undefined = final
      ? [final.pointsTeam1, final.pointsTeam2]
      : latest?.scoreTeam1 !== undefined && latest.scoreTeam2 !== undefined
        ? [latest.scoreTeam1, latest.scoreTeam2]
        : undefined;
    const venue = m.location?.locationStadium;
    return {
      id: `bl1-${m.matchID}`,
      home: m.team1.teamName,
      away: m.team2.teamName,
      startsAt: m.matchDateTimeUTC,
      finished: m.matchIsFinished,
      ...(score ? { score } : {}),
      ...(venue ? { venue } : {}),
    };
  });
}

async function loadBundesliga(season: number): Promise<LeagueData> {
  const base = "https://api.openligadb.de";
  const [matches, table, scorers] = await Promise.all([
    fetchJson(`${base}/getmatchdata/bl1/${season}`),
    fetchJson(`${base}/getbltable/bl1/${season}`),
    fetchJson(`${base}/getgoalgetters/bl1/${season}`).catch(() => []),
  ]);
  return {
    matches: parseLigaMatches(matches),
    table: ligaTable.parse(table).map((t, index) => ({
      rank: index + 1,
      name: t.teamName,
      played: t.matches,
      won: t.won,
      drawn: t.draw,
      lost: t.lost,
      goalsFor: t.goals,
      goalsAgainst: t.opponentGoals,
      points: t.points,
    })),
    scorers: ligaScorers
      .parse(scorers)
      .filter((s) => s.goalGetterName)
      .sort((a, b) => b.goalCount - a.goalCount)
      .slice(0, 6)
      .map((s) => ({
        name: s.goalGetterName ?? "",
        detail: "Bundesliga goals",
        value: String(s.goalCount),
      })),
  };
}

// --- openfootball: Premier League, no key, updated by volunteers -------------

const pair = z.tuple([z.number(), z.number()]);
const openFootball = z.object({
  matches: z.array(
    z.object({
      date: z.string(),
      time: z.string().optional(),
      team1: z.string(),
      team2: z.string(),
      score: z.union([pair, z.object({ ft: pair.optional() })]).nullish(),
    }),
  ),
});
const shortClubName = (name: string) => name.replace(/^AFC\s+/, "").replace(/\s+A?FC$/, "");

export function parseOpenFootball(input: unknown): Match[] {
  return openFootball.parse(input).matches.map((m) => {
    const home = shortClubName(m.team1);
    const away = shortClubName(m.team2);
    const score = Array.isArray(m.score) ? m.score : m.score?.ft;
    const time = m.time && /^\d{2}:\d{2}$/.test(m.time) ? m.time : undefined;
    return {
      id: `pl-${m.date}-${slugify(home)}-${slugify(away)}`,
      home,
      away,
      startsAt: time ? zonedTimeToIso(m.date, time, "Europe/London") : `${m.date}T00:00:00.000Z`,
      ...(time ? {} : { dateOnly: true }),
      finished: Boolean(score),
      ...(score ? { score } : {}),
    };
  });
}

async function loadOpenFootball(season: number): Promise<LeagueData> {
  const folder = `${season}-${String(season + 1).slice(2)}`;
  const matches = parseOpenFootball(
    await fetchJson(
      `https://raw.githubusercontent.com/openfootball/football.json/master/${folder}/en.1.json`,
    ),
  );
  return { matches, table: computeTable(matches), scorers: [] };
}

/** How far the results reach, and whether finished matches are missing one. */
export function resultCoverage(matches: Match[], now: number) {
  const scored = matches.filter((m) => m.finished).map((m) => m.startsAt);
  const missing = matches.filter(
    (m) => !m.finished && Date.parse(m.startsAt) < now - 2 * DAY,
  ).length;
  return { through: scored.sort().at(-1)?.slice(0, 10), missing };
}

// --- football-data.org: Premier League, optional free key --------------------

const fdTeam = z.object({ name: z.string().nullable() });
const fdMatches = z.object({
  matches: z.array(
    z.object({
      id: z.number(),
      utcDate: z.string(),
      status: z.string(),
      homeTeam: fdTeam,
      awayTeam: fdTeam,
      score: z.object({
        fullTime: z.object({ home: z.number().nullable(), away: z.number().nullable() }),
      }),
    }),
  ),
});
const fdScorers = z.object({
  scorers: z.array(
    z.object({
      player: z.object({ name: z.string() }),
      team: fdTeam,
      goals: z.number().nullable(),
    }),
  ),
});

export function parseFootballData(input: unknown): Match[] {
  return fdMatches.parse(input).matches.flatMap((m) => {
    if (!m.homeTeam.name || !m.awayTeam.name) return [];
    const { home, away } = m.score.fullTime;
    return {
      id: `pl-${m.id}`,
      home: shortClubName(m.homeTeam.name),
      away: shortClubName(m.awayTeam.name),
      startsAt: m.utcDate,
      finished: m.status === "FINISHED",
      ...(home !== null && away !== null ? { score: [home, away] as [number, number] } : {}),
    };
  });
}

async function loadFootballData(season: number, key: string): Promise<LeagueData> {
  const base = "https://api.football-data.org/v4/competitions/PL";
  const headers = { "X-Auth-Token": key };
  const [matches, scorers] = await Promise.all([
    fetchJson(`${base}/matches?season=${season}`, headers),
    fetchJson(`${base}/scorers?season=${season}&limit=6`, headers).catch(() => ({ scorers: [] })),
  ]);
  const parsed = parseFootballData(matches);
  return {
    matches: parsed,
    table: computeTable(parsed),
    scorers: fdScorers.parse(scorers).scorers.map((s) => ({
      name: s.player.name,
      detail: `${shortClubName(s.team.name ?? "")} · Goals`,
      value: String(s.goals ?? 0),
    })),
  };
}

// --- Public API --------------------------------------------------------------

export async function getLeague(id: LeagueId, now = new Date()): Promise<League> {
  const season = footballSeason(now);
  const key = process.env["FOOTBALL_DATA_API_KEY"];
  const build = (result: Cached<LeagueData>, source: SourceInfo): League => ({
    id,
    season,
    ...result.value,
    source,
  });

  if (id === "bl1") {
    const result = await cached(`bl1:${season}`, 10 * MINUTE, () => loadBundesliga(season));
    return build(
      result,
      describeSource(result, {
        label: "OpenLigaDB",
        url: "https://www.openligadb.de",
        coverage: `Bundesliga ${seasonName(season)}`,
      }),
    );
  }

  if (key) {
    try {
      const result = await cached(`pl-fd:${season}`, 10 * MINUTE, () =>
        loadFootballData(season, key),
      );
      return build(
        result,
        describeSource(result, {
          label: "football-data.org",
          url: "https://www.football-data.org",
          coverage: `Premier League ${seasonName(season)}`,
        }),
      );
    } catch {
      // Fall through to the open dataset, which is labelled with its own age.
    }
  }

  const result = await cached(`pl-open:${season}`, 6 * 60 * MINUTE, () => loadOpenFootball(season));
  const { through, missing } = resultCoverage(result.value.matches, now.getTime());
  const source = describeSource(result, {
    label: "openfootball",
    url: "https://github.com/openfootball/football.json",
    coverage: `Premier League ${seasonName(season)}, results through ${through ?? "none yet"}`,
  });
  return build(
    result,
    missing
      ? {
          ...source,
          status: "stale",
          note: `This volunteer dataset is missing ${missing} played matches, so the table is out of date. A free football-data.org key adds current results.`,
        }
      : source,
  );
}

export function toMatchEvent(league: League, match: Match, now: number): SportEvent {
  const start = Date.parse(match.startsAt);
  const status = match.finished
    ? "finished"
    : now < start + (match.dateOnly ? DAY : 0)
      ? "upcoming"
      : now < start + MATCH_LENGTH && league.source.status === "current"
        ? "in-play"
        : "awaiting-result";
  return {
    id: match.id,
    sport: "football",
    league: LEAGUES[league.id].name,
    title: `${match.home} vs ${match.away}`,
    sides: [match.home, match.away],
    startsAt: new Date(start).toISOString(),
    ...(match.dateOnly ? { dateOnly: true } : {}),
    ...(match.venue ? { venue: match.venue } : {}),
    status,
    ...(match.score && status !== "upcoming" ? { score: match.score } : {}),
    source: league.source,
    officialUrl: LEAGUES[league.id].officialUrl,
  };
}

export function leagueEvents(league: League, now = Date.now()) {
  const events = league.matches
    .map((m) => toMatchEvent(league, m, now))
    .sort((a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? ""));
  return {
    upcoming: events.filter((e) => e.status === "upcoming" || e.status === "in-play"),
    recent: events.filter((e) => e.status === "finished").reverse(),
  };
}

export const teamId = (league: LeagueId, name: string) => `${league}-${slugify(name)}`;
