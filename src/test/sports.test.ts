import { afterEach, describe, expect, setSystemTime, spyOn, test } from "bun:test";
import { footballSeason, zonedTimeToIso } from "../lib/sports/dates";
import { toRaceEvent } from "../lib/sports/f1.server";
import {
  computeTable,
  parseFootballData,
  parseLigaMatches,
  parseOpenFootball,
  resultCoverage,
  toMatchEvent,
  type League,
} from "../lib/sports/football.server";
import { sameName, slugify } from "../lib/sports/names";
import { cached, clearProviderCache, createSpacer } from "../lib/sports/provider.server";
import { textParam } from "../lib/search-params";

describe("dates", () => {
  test("a football season starts in July", () => {
    expect(footballSeason(new Date("2027-02-01T00:00:00Z"))).toBe(2026);
    expect(footballSeason(new Date("2027-08-01T00:00:00Z"))).toBe(2027);
  });
  test("UK kick-off times follow daylight saving", () => {
    expect(zonedTimeToIso("2026-12-26", "15:00", "Europe/London")).toBe("2026-12-26T15:00:00.000Z");
    expect(zonedTimeToIso("2026-08-22", "15:00", "Europe/London")).toBe("2026-08-22T14:00:00.000Z");
  });
});

describe("names", () => {
  test("matches the same club across spellings but not its rival", () => {
    expect(sameName("Bayern Munich", "FC Bayern München")).toBe(true);
    expect(sameName("Manchester City", "Manchester United")).toBe(false);
    expect(slugify("Jokić & Müller")).toBe("jokic-muller");
  });
  test("numeric search terms stay text", () => {
    expect(textParam(76)).toBe("76");
    expect(textParam(undefined)).toBe("");
    expect(textParam({ a: 1 })).toBe("");
  });
});

describe("football", () => {
  const match = (home: string, away: string, score?: [number, number]) => ({
    id: `pl-${home}`,
    home,
    away,
    startsAt: "2026-09-01T14:00:00.000Z",
    finished: Boolean(score),
    ...(score ? { score } : {}),
  });

  test("the table counts points, goal difference and unplayed teams", () => {
    const table = computeTable([
      match("A", "B", [3, 0]),
      match("C", "A", [1, 1]),
      match("B", "C", [0, 1]),
      match("D", "A"),
    ]);
    expect(table.map((r) => [r.name, r.points, r.played])).toEqual([
      ["A", 4, 2],
      ["C", 4, 2],
      ["D", 0, 0],
      ["B", 0, 2],
    ]);
  });

  test("OpenLigaDB uses the full-time score, not half-time", () => {
    const [parsed] = parseLigaMatches([
      {
        matchID: 5,
        matchDateTimeUTC: "2026-12-20T14:30:00Z",
        team1: { teamName: "FC Bayern München" },
        team2: { teamName: "SC Freiburg" },
        matchIsFinished: true,
        matchResults: [
          { resultTypeID: 1, pointsTeam1: 1, pointsTeam2: 0 },
          { resultTypeID: 2, pointsTeam1: 2, pointsTeam2: 2 },
        ],
        goals: [],
      },
    ]);
    expect(parsed).toMatchObject({ id: "bl1-5", score: [2, 2], finished: true });
  });

  test("openfootball and football-data.org become the same shape", () => {
    const [open] = parseOpenFootball({
      matches: [
        {
          date: "2026-08-22",
          time: "15:00",
          team1: "Arsenal FC",
          team2: "Everton FC",
          score: { ft: [1, 0] },
        },
      ],
    });
    expect(open).toMatchObject({
      home: "Arsenal",
      startsAt: "2026-08-22T14:00:00.000Z",
      score: [1, 0],
    });
    const [data] = parseFootballData({
      matches: [
        {
          id: 1,
          utcDate: "2026-08-22T14:00:00Z",
          status: "SCHEDULED",
          homeTeam: { name: "Arsenal FC" },
          awayTeam: { name: "Everton FC" },
          score: { fullTime: { home: null, away: null } },
        },
      ],
    });
    expect(data?.finished).toBe(false);
    expect(data?.score).toBeUndefined();
  });

  test("missing results are counted, not hidden", () => {
    const now = Date.parse("2026-10-01T00:00:00Z");
    expect(resultCoverage([match("A", "B", [1, 0]), match("C", "D")], now)).toEqual({
      through: "2026-09-01",
      missing: 1,
    });
  });

  test("a match is only 'in play' when the source is current", () => {
    const fixture = match("A", "B");
    const during = Date.parse(fixture.startsAt) + 30 * 60_000;
    const league = (status: "current" | "stale") =>
      ({ id: "pl", source: { status, label: "x" } }) as League;
    expect(toMatchEvent(league("current"), fixture, during).status).toBe("in-play");
    expect(toMatchEvent(league("stale"), fixture, during).status).toBe("awaiting-result");
    expect(toMatchEvent(league("current"), fixture, during - 3_600_000).status).toBe("upcoming");
  });
});

test("a race without a result never claims a winner", () => {
  const race = {
    season: "2026",
    round: "1",
    raceName: "Test Grand Prix",
    date: "2026-03-08",
    time: "15:00:00Z",
    Circuit: { circuitName: "Track", Location: { country: "Land" } },
  } as unknown as Parameters<typeof toRaceEvent>[0];
  const source = { status: "current", label: "x" } as const;
  const start = Date.parse("2026-03-08T15:00:00Z");
  expect(toRaceEvent(race, source, start - 1).status).toBe("upcoming");
  const later = toRaceEvent(race, source, start + 24 * 3_600_000);
  expect(later.status).toBe("awaiting-result");
  expect(later.result).toBeUndefined();
});

test("rate-limited providers get spaced requests", async () => {
  const spaced = createSpacer(40);
  const starts: number[] = [];
  await Promise.all([1, 2, 3].map(() => spaced(async () => starts.push(performance.now()))));
  expect(starts[2]! - starts[0]!).toBeGreaterThanOrEqual(75);
});

describe("provider cache", () => {
  afterEach(() => {
    clearProviderCache();
    setSystemTime();
  });

  test("shares simultaneous requests", async () => {
    let calls = 0;
    const load = async () => ++calls;
    await Promise.all([cached("k", 1000, load), cached("k", 1000, load)]);
    expect(calls).toBe(1);
  });

  test("serves the last copy marked stale when the provider fails", async () => {
    const log = spyOn(console, "error").mockImplementation(() => undefined);
    setSystemTime(new Date("2026-01-01T00:00:00Z"));
    await cached("k", 1000, async () => "good");
    setSystemTime(new Date("2026-01-01T00:01:00Z"));
    const fail = async () => Promise.reject(new Error("down"));
    expect(await cached("k", 1000, fail)).toMatchObject({ value: "good", stale: true });
    await expect(cached("other", 1000, fail)).rejects.toThrow("unavailable");
    log.mockRestore();
  });
});
