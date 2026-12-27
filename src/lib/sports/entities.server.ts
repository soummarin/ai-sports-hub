import { DEMO_SOURCE, findDemoTeam } from "./demo";
import { getDriver, driverName, raceStart } from "./f1.server";
import { LEAGUES, getLeague, leagueEvents, teamId, type LeagueId } from "./football.server";
import { sameName, slugify } from "./names";
import type { SourceInfo } from "./types";

export type EntityDetails = {
  kind: "team" | "driver";
  sport: "football" | "f1" | "nba";
  id: string;
  name: string;
  subtitle: string;
  source: SourceInfo;
  facts: { label: string; value: string }[];
  stats: { label: string; value: string }[];
  recent: {
    id: string;
    date: string;
    competition: string;
    title: string;
    score: string;
    result: string;
    venue?: string;
  }[];
};

const DRIVER_IDS: Record<string, string> = { verstappen: "max_verstappen" };

export async function driverDetails(id: string): Promise<EntityDetails | null> {
  // Older links used slugs such as "max-verstappen"; most provider ids are surnames.
  const surname = id.split(/[-_]/).at(-1) ?? id;
  const found =
    (await getDriver(id)) ??
    (id.includes("-") ? await getDriver(DRIVER_IDS[surname] ?? surname) : null);
  if (!found) return null;
  const { driver, standing, races } = found;
  const recent = races
    .slice(-5)
    .reverse()
    .flatMap((race) => {
      const result = race.Results[0];
      return result
        ? [
            {
              id: `f1-${race.season}-${race.round}`,
              date: raceStart(race),
              competition: `Round ${race.round}`,
              title: race.raceName,
              score: `P${result.position}`,
              result: result.status,
              venue: race.Circuit.circuitName,
            },
          ]
        : [];
    });
  const podiums = races.filter((r) => (r.Results[0]?.position ?? 99) <= 3).length;
  return {
    kind: "driver",
    sport: "f1",
    id: driver.driverId,
    name: driverName(driver),
    subtitle: `${standing?.Constructors.at(-1)?.name ?? "Not in the current standings"} · Formula 1`,
    source: found.source,
    facts: [
      { label: "Team", value: standing?.Constructors.at(-1)?.name ?? "None listed" },
      { label: "Nationality", value: driver.nationality ?? "Not listed" },
      { label: "Car number", value: driver.permanentNumber ?? "Not listed" },
      { label: "Date of birth", value: driver.dateOfBirth ?? "Not listed" },
    ],
    stats: [
      { label: "Championship", value: standing?.position ? `#${standing.position}` : "Unranked" },
      { label: "Points", value: String(standing?.points ?? 0) },
      { label: "Season wins", value: String(standing?.wins ?? 0) },
      { label: "Season podiums", value: String(podiums) },
    ],
    recent,
  };
}

export async function teamDetails(id: string): Promise<EntityDetails | null> {
  if (id.startsWith("nba-")) {
    const demo = findDemoTeam(id);
    if (!demo) return null;
    return {
      kind: "team",
      sport: "nba",
      id,
      name: demo.name,
      subtitle: "NBA · sample profile",
      source: DEMO_SOURCE,
      facts: [{ label: "Data mode", value: "Demo" }],
      stats: [
        { label: "Sample wins", value: String(demo.wins) },
        { label: "Sample games", value: String(demo.played) },
      ],
      recent: [],
    };
  }

  const prefix = /^(bl1|pl)-/.exec(id)?.[1] as LeagueId | undefined;
  // Older links had no league, e.g. "arsenal" or "api-42-arsenal".
  const slug = id.replace(/^(bl1|pl|api-\d+)-/, "");
  let failure: unknown;
  for (const leagueId of prefix ? [prefix] : (["pl", "bl1"] as const)) {
    let league;
    try {
      league = await getLeague(leagueId);
    } catch (error) {
      failure = error;
      continue;
    }
    const row =
      league.table.find((t) => slugify(t.name) === slug) ??
      league.table.find((t) => sameName(t.name, slug));
    if (!row) continue;
    const events = leagueEvents(league);
    const plays = (sides?: [string, string]) => sides?.includes(row.name);
    const next = events.upcoming.find((e) => plays(e.sides));
    return {
      kind: "team",
      sport: "football",
      id: teamId(leagueId, row.name),
      name: row.name,
      subtitle: `${LEAGUES[leagueId].name} · Football`,
      source: league.source,
      facts: [
        { label: "Competition", value: LEAGUES[leagueId].name },
        { label: "Table rank", value: `#${row.rank}` },
        { label: "Points", value: `${row.points} from ${row.played} matches` },
        { label: "Next match", value: next?.title ?? "None scheduled" },
      ],
      stats: [
        { label: "Record", value: `${row.won}W · ${row.drawn}D · ${row.lost}L` },
        { label: "Goals for", value: String(row.goalsFor) },
        { label: "Goals against", value: String(row.goalsAgainst) },
        { label: "Goal difference", value: String(row.goalsFor - row.goalsAgainst) },
      ],
      recent: events.recent
        .filter((e) => plays(e.sides) && e.score)
        .slice(0, 5)
        .map((e) => {
          const [home, away] = e.score ?? [0, 0];
          const difference = e.sides?.[0] === row.name ? home - away : away - home;
          return {
            id: e.id,
            date: e.startsAt ?? "",
            competition: e.league,
            title: e.title,
            score: `${home} - ${away}`,
            result: difference > 0 ? "W" : difference < 0 ? "L" : "D",
            ...(e.venue ? { venue: e.venue } : {}),
          };
        }),
    };
  }
  if (failure) throw failure;
  return null;
}
