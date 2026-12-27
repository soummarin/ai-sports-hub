/**
 * Loaded into the test server with `node --import`. Replaces outgoing requests
 * with fixed answers, so browser tests need no network, keys or database. Any
 * request to an unexpected host fails.
 */
const DAY = 86_400_000;
const at = (days) => new Date(Date.now() + days * DAY).toISOString();
const year = new Date().getUTCFullYear();
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const drivers = [
  ["ada", "Ada", "Swift", "Falcon", 1, 50],
  ["ben", "Ben", "Stone", "Falcon", 2, 36],
  ["cy", "Cy", "Reed", "Comet", 3, 30],
].map(([driverId, givenName, familyName, team, position, points]) => ({
  position: String(position),
  points: String(points),
  wins: position === 1 ? "2" : "0",
  Driver: { driverId, givenName, familyName, nationality: "Test" },
  Constructor: { constructorId: team.toLowerCase(), name: team },
}));
const race = (round, days) => ({
  season: String(year),
  round: String(round),
  raceName: `Testland Grand Prix ${round}`,
  date: at(days).slice(0, 10),
  time: "13:00:00Z",
  Circuit: { circuitName: "Test Ring", Location: { locality: "Town", country: "Testland" } },
});
const races = [race(1, -20), race(2, -6), race(3, 8)];
const results = (r) => ({
  ...r,
  Results: drivers.map((d) => ({ ...d, status: "Finished", grid: d.position })),
});
const table = (list) => json({ MRData: { RaceTable: { Races: list } } });
const standings = (list) => json({ MRData: { StandingsTable: { StandingsLists: [list] } } });

function f1(path) {
  if (path.endsWith("driverstandings.json"))
    return standings({
      season: String(year),
      round: "2",
      DriverStandings: drivers.map((d) => ({ ...d, Constructors: [d.Constructor] })),
    });
  if (path.endsWith("constructorstandings.json"))
    return standings({
      season: String(year),
      round: "2",
      ConstructorStandings: [{ ...drivers[0], points: "86" }],
    });
  const single = /^\d+\/(\d+)\/results/.exec(path);
  if (single) return table(single[1] < 3 ? [results(races[single[1] - 1])] : []);
  if (path.includes("results")) return table([results(races[1])]);
  if (path.startsWith("drivers/"))
    return json({
      MRData: {
        DriverTable: {
          Drivers: drivers.map((d) => d.Driver).filter((d) => path.includes(`/${d.driverId}.`)),
        },
      },
    });
  return table(path.startsWith(String(year)) ? races : []);
}

const ligaMatch = (matchID, days, score) => ({
  matchID,
  matchDateTimeUTC: at(days),
  team1: { teamName: "SC Freiburg" },
  team2: { teamName: "FC Bayern München" },
  matchIsFinished: Boolean(score),
  matchResults: score ? [{ resultTypeID: 2, pointsTeam1: score[0], pointsTeam2: score[1] }] : [],
  goals: [],
});
const ligaRow = (teamName, points) => ({
  teamName,
  points,
  matches: 1,
  won: points ? 1 : 0,
  draw: 0,
  lost: points ? 0 : 1,
  goals: 2,
  opponentGoals: 1,
});

function liga(path) {
  if (path.includes("getmatchdata")) return json([ligaMatch(1, -5, [2, 1]), ligaMatch(2, 3)]);
  if (path.includes("getbltable"))
    return json([ligaRow("SC Freiburg", 3), ligaRow("FC Bayern München", 0)]);
  return json([]);
}

/** Results stop long ago on purpose, so the table must be shown as out of date. */
const premierLeague = () =>
  json({
    matches: [
      {
        date: at(-60).slice(0, 10),
        time: "15:00",
        team1: "Arsenal FC",
        team2: "Everton FC",
        score: { ft: [1, 0] },
      },
      { date: at(-30).slice(0, 10), time: "15:00", team1: "Everton FC", team2: "Arsenal FC" },
      { date: at(5).slice(0, 10), time: "15:00", team1: "Everton FC", team2: "Arsenal FC" },
    ],
  });

function openRouter(body) {
  const { messages } = JSON.parse(body);
  const system = messages.find((m) => m.role === "system").content;
  const question = messages.at(-1).content;
  if (question.includes("busy")) return json({ error: { message: "slow down" } }, 429);
  if (question.includes("drops"))
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(
            new TextEncoder().encode(
              'data: {"id":"1","created":1,"model":"m","choices":[{"index":0,"delta":{"content":"Partial"}}]}\n\n',
            ),
          );
          setTimeout(() => controller.error(new Error("connection lost")), 200);
        },
      }),
      { headers: { "content-type": "text/event-stream" } },
    );
  const chunk = (delta, finish_reason = null) =>
    `data: ${JSON.stringify({ id: "1", created: 1, model: "m", choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
  const leader = /1\. (.+?): (\d+) points/.exec(system);
  const text = question.includes("nothing")
    ? ""
    : `Verified leader: ${leader ? `${leader[1]} with ${leader[2]}` : "not available"}.`;
  return new Response(
    `${chunk({ role: "assistant", content: text })}${chunk({}, "stop")}data: [DONE]\n\n`,
    {
      headers: { "content-type": "text/event-stream" },
    },
  );
}

// One saved favorites list per account; "broken" always fails to load.
const favorites = new Map();
function supabase(url, init) {
  const headers = new Headers(init?.headers);
  const token = headers.get("authorization")?.split(" ")[1] ?? "";
  let user = "";
  try {
    user = JSON.parse(Buffer.from(token.split(".")[1], "base64url")).sub;
  } catch {
    // Anonymous request.
  }
  if (url.pathname === "/auth/v1/user") return json({ id: user, aud: "authenticated" });
  if (url.pathname.endsWith("/user_favorites")) {
    if (user.endsWith("bad")) return json({ message: "down" }, 500);
    if (init?.method === "POST") {
      const row = [JSON.parse(init.body)].flat()[0];
      favorites.set(user, { items: row.items, updated_at: row.updated_at });
      return json({ updated_at: row.updated_at });
    }
    const saved = favorites.get(user);
    return json(saved ? [saved] : []);
  }
  if (url.pathname.endsWith("/get_community_totals"))
    return json([
      { catalog_id: "debate-0", choice: "a", votes: 3 },
      { catalog_id: "debate-0", choice: "b", votes: 1 },
    ]);
  return json([]);
}

globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.host === "api.jolpi.ca" && !new Headers(init?.headers).has("user-agent"))
    return json({}, 403);
  if (url.host === "api.jolpi.ca") return f1(url.pathname.replace("/ergast/f1/", ""));
  if (url.host === "api.openligadb.de") return liga(url.pathname);
  if (url.host === "raw.githubusercontent.com") return premierLeague();
  if (url.host === "openrouter.ai") return openRouter(init.body);
  if (url.host === "supabase.test") return supabase(url, init);
  throw new Error(`Unexpected request to ${url.host}`);
};
