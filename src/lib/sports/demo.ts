import type { HubData, SourceInfo, Sport, SportEvent } from "./types";
import { slugify } from "./names";

/**
 * Sample content for sports without a free, reliable data source. It is only
 * ever returned with DEMO_SOURCE attached, which the UI shows as a "Demo" badge.
 */
export const DEMO_SOURCE: SourceInfo = {
  status: "demo",
  label: "Sample data",
  note: "Illustrative sample, not real standings, results or schedules. No free, reliable data source is connected for this sport.",
};

const NBA_TEAMS: [string, number, number][] = [
  ["Boston Celtics", 64, 51],
  ["Denver Nuggets", 64, 47],
  ["Oklahoma City Thunder", 64, 46],
  ["LA Clippers", 64, 44],
  ["Milwaukee Bucks", 64, 43],
  ["Minnesota Timberwolves", 64, 42],
];
const UFC_DIVISIONS = [
  "Heavyweight",
  "Light heavyweight",
  "Middleweight",
  "Welterweight",
  "Lightweight",
  "Featherweight",
];

export const nbaTeamId = (name: string) => `nba-${slugify(name)}`;
export const findDemoTeam = (id: string) => {
  const row = NBA_TEAMS.find(([name]) => nbaTeamId(name) === id);
  return row ? { name: row[0], played: row[1], wins: row[2] } : null;
};

const matchup = (sport: Sport, n: number, league: string, a: string, b: string): SportEvent => ({
  id: `demo-${sport}-${n}`,
  sport,
  league,
  title: `${a} vs ${b}`,
  sides: [a, b],
  status: "sample",
  source: DEMO_SOURCE,
  officialUrl: sport === "nba" ? "https://www.nba.com/games" : "https://www.ufc.com/events",
});

export const demoEvents: SportEvent[] = [
  matchup("nba", 1, "NBA · sample matchup", "Los Angeles Lakers", "Boston Celtics"),
  matchup("nba", 2, "NBA · sample matchup", "Golden State Warriors", "Denver Nuggets"),
  matchup("ufc", 1, "UFC · sample matchup", "Striker", "Grappler"),
];

export function demoHub(sport: "nba" | "ufc"): HubData {
  const nba = sport === "nba";
  return {
    tables: [
      {
        title: nba ? "Sample standings" : "Weight divisions",
        kind: nba ? "team" : "fighter",
        valueLabel: nba ? "Wins" : "",
        playedLabel: nba ? "Played" : "",
        detailLabel: "",
        rows: nba
          ? NBA_TEAMS.map(([name, played, value], i) => ({
              rank: i + 1,
              name,
              played,
              value,
              entityId: nbaTeamId(name),
            }))
          : UFC_DIVISIONS.map((name, i) => ({ rank: i + 1, name })),
        source: DEMO_SOURCE,
      },
    ],
    performers: { title: "Top performers", rows: [] },
    upcoming: demoEvents.filter((e) => e.sport === sport),
    recent: [],
    briefs: [],
    issues: [],
  };
}
