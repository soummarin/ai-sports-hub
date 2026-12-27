import model from "../../data/f1-model.json";
import nextRace from "../../data/f1-next-race.json";
import { driverDetails, teamDetails, type EntityDetails } from "../sports/entities.server";
import { getEventDetail, getHubData, type HubKey } from "../sports/hub.server";
import type { HubData, SourceInfo, Sport } from "../sports/types";
import type { ChatRequest } from "./chat-request";

export type AiSource = Pick<SourceInfo, "label" | "url" | "coverage" | "status" | "fetchedAt">;

const KEYWORDS: [HubKey, RegExp][] = [
  [
    "f1",
    /\b(f1|formula|grand prix|gp|race|races|racing|driver|drivers|constructors?|podium|pole|qualifying|verstappen|norris|leclerc|piastri|hamilton|russell|antonelli|ferrari|mclaren|mercedes|red bull)\b/i,
  ],
  [
    "bl1",
    /\b(football|soccer|bundesliga|bayern|dortmund|leverkusen|leipzig|german|striker|goals?|match(es)?|fixtures?)\b/i,
  ],
  [
    "pl",
    /\b(football|soccer|premier league|epl|arsenal|chelsea|liverpool|manchester|man city|man united|tottenham|spurs|everton|english|match(es)?|fixtures?)\b/i,
  ],
  ["nba", /\b(nba|basketball|lakers|celtics|warriors|nuggets|bucks)\b/i],
  ["ufc", /\b(ufc|mma|fight|fighter|knockout|octagon)\b/i],
];
const FAVORITE_KEYS: Record<Sport, HubKey[]> = {
  football: ["bl1", "pl"],
  f1: ["f1"],
  nba: ["nba"],
  ufc: ["ufc"],
};

/** Picks which data to load from the question, falling back to the user's favorites. */
export function chooseTopics(question: string, favorites: ChatRequest["favorites"]): HubKey[] {
  const mentioned = KEYWORDS.filter(([, pattern]) => pattern.test(question)).map(([key]) => key);
  if (mentioned.length) return mentioned;
  const liked = [...new Set(favorites.flatMap((f) => FAVORITE_KEYS[f.sport]))];
  return liked.length ? liked : ["f1", "bl1"];
}

const heading = (title: string, source: SourceInfo) =>
  `## ${title}\nSource: ${source.label}${source.coverage ? `; covers ${source.coverage}` : ""}; status: ${source.status}${source.fetchedAt ? `; fetched ${source.fetchedAt.slice(0, 16)}Z` : ""}${source.note ? `. ${source.note}` : ""}`;

const eventLine = (e: HubData["upcoming"][number]) =>
  `- ${e.startsAt?.slice(0, e.dateOnly ? 10 : 16) ?? "no date"} ${e.title}${e.score ? ` ${e.score.join("-")}` : ""}${e.result ? ` (${e.result})` : ""}${e.status === "in-play" ? " (in play, score may lag)" : ""}`;

export function describeHub(hub: HubData): { text: string; sources: SourceInfo[] } {
  const real = hub.tables.filter((t) => t.source.status !== "demo");
  if (!real.length) return { text: "", sources: [] };
  const lines = real.map(
    (t) =>
      `${heading(t.title, t.source)}\n${t.rows
        .map(
          (r) =>
            `${r.rank}. ${r.name}: ${r.value} ${t.valueLabel.toLowerCase()}, ${t.playedLabel.toLowerCase()} ${r.played}${r.detail ? `, ${t.detailLabel.toLowerCase()} ${r.detail}` : ""}`,
        )
        .join("\n")}`,
  );
  const firstSource = real[0]?.source;
  if (hub.performers.rows.length && firstSource) {
    lines.push(
      `${heading(hub.performers.title, firstSource)}\n${hub.performers.rows.map((p) => `- ${p.name} (${p.detail}): ${p.value}`).join("\n")}`,
    );
  }
  for (const [title, events] of [
    ["Upcoming", hub.upcoming],
    ["Latest results", hub.recent],
  ] as const) {
    if (events[0])
      lines.push(`${heading(title, events[0].source)}\n${events.map(eventLine).join("\n")}`);
  }
  if (hub.issues.length) lines.push(`Known gaps: ${hub.issues.join(" ")}`);
  return { text: lines.join("\n\n"), sources: real.map((t) => t.source) };
}

function describeModel(): { text: string; source: SourceInfo } {
  const test = model.preWeekend.test;
  const source: SourceInfo = {
    status: "historical",
    label: "App's F1 podium model",
    coverage: `trained on results through ${model.dataThrough}`,
  };
  const next =
    nextRace.status === "predicted" && "drivers" in nextRace
      ? `Next race estimate: ${JSON.stringify(nextRace)}`
      : "No upcoming race is scheduled in the data, so there is no current prediction.";
  return {
    source,
    text: `${heading("F1 podium model (statistical estimate, not a fact)", source)}\nOn ${model.splits.test.races} unseen races, its three highest-rated drivers made the podium ${(test.top3Precision * 100).toFixed(0)}% of the time. Picking the top three of the championship scored ${(model.baselines["Championship order only"].top3Precision * 100).toFixed(0)}%. ${next}`,
  };
}

function describeEntity(details: EntityDetails) {
  return `${heading(`${details.name} (${details.subtitle})`, details.source)}\n${[...details.facts, ...details.stats].map((f) => `- ${f.label}: ${f.value}`).join("\n")}\nRecent results:\n${details.recent.map((r) => `- ${r.date.slice(0, 10)} ${r.title}: ${r.score} (${r.result})`).join("\n") || "none available"}`;
}

async function describeSubject(subject: NonNullable<ChatRequest["subject"]>) {
  if (subject.type === "event") {
    const detail = await getEventDetail(subject.id);
    if (!detail) return null;
    const { event, classification } = detail;
    const key: HubKey = /^(bl1|pl)-/.test(event.id)
      ? (event.id.split("-")[0] as HubKey)
      : (event.sport as HubKey);
    return {
      topics: [key],
      source: event.source,
      text: `${heading(`Subject of this question: ${event.title}`, event.source)}\n${event.league}. Status: ${event.status}.\n${eventLine(event)}\n${classification
        .slice(0, 10)
        .map((c) => `${c.position}. ${c.name} (${c.team}), started ${c.grid ?? "?"}`)
        .join("\n")}`,
    };
  }
  const details = await (subject.type === "team" ? teamDetails : driverDetails)(subject.id);
  return details && { topics: [], source: details.source, text: describeEntity(details) };
}

/** Collects verified facts for a question. Never throws: missing data is stated, not hidden. */
export async function buildAiContext(request: ChatRequest) {
  const question = request.messages
    .filter((m) => m.role === "user")
    .slice(-2)
    .map((m) => m.content)
    .join("\n");
  const texts = [`Current date: ${new Date().toISOString().slice(0, 10)}`];
  const sources: SourceInfo[] = [];

  const subject = request.subject ? await describeSubject(request.subject).catch(() => null) : null;
  if (subject) {
    texts.push(subject.text);
    sources.push(subject.source);
  }
  const topics = subject ? subject.topics : chooseTopics(question, request.favorites);
  const hubs = await Promise.all(
    topics.map(async (key) => ({ key, hub: await getHubData(key).catch(() => null) })),
  );
  for (const { key, hub } of hubs) {
    const described = hub && describeHub(hub);
    if (described?.text) {
      texts.push(described.text);
      sources.push(...described.sources);
    } else {
      texts.push(`No verified current data is available for ${key.toUpperCase()}.`);
    }
  }
  if (topics.includes("f1") && /predict|podium|model|probab|chance|favou?rite/i.test(question)) {
    const described = describeModel();
    texts.push(described.text);
    sources.push(described.source);
  }

  const unique = new Map(
    sources
      .filter((s) => s.status !== "demo")
      .map((s): [string, AiSource] => [
        `${s.label}|${s.coverage}`,
        {
          label: s.label,
          status: s.status,
          ...(s.url ? { url: s.url } : {}),
          ...(s.coverage ? { coverage: s.coverage } : {}),
          ...(s.fetchedAt ? { fetchedAt: s.fetchedAt } : {}),
        },
      ]),
  );
  return { text: texts.join("\n\n"), sources: [...unique.values()] };
}
