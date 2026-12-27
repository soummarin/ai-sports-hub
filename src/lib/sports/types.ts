export type Sport = "football" | "f1" | "nba" | "ufc";
export const SPORTS: Sport[] = ["football", "f1", "nba", "ufc"];

/**
 * Where a block of data came from. Every table, list and card carries one, so
 * the UI can never show numbers without saying what they are.
 */
export type SourceInfo = {
  status: "current" | "stale" | "historical" | "demo" | "unavailable";
  label: string;
  url?: string;
  /** When this server last fetched it. */
  fetchedAt?: string;
  /** What the data covers, e.g. "after round 23". */
  coverage?: string;
  /** Extra explanation, always shown for anything but current data. */
  note?: string;
};

export type Standing = {
  rank: number;
  name: string;
  /** Route id of the matching profile, when there is one. */
  entityId?: string;
  detail?: string;
  played?: number;
  value?: number;
};

export type StandingsTable = {
  title: string;
  kind: "driver" | "constructor" | "team" | "fighter";
  valueLabel: string;
  playedLabel: string;
  detailLabel: string;
  rows: Standing[];
  source: SourceInfo;
};

export type Performer = { name: string; detail: string; value: string; entityId?: string };

export type SportEvent = {
  id: string;
  sport: Sport;
  league: string;
  title: string;
  /** Two sides for a match; absent for a race. */
  sides?: [string, string];
  /** ISO time. Absent for sample matchups, which have no real date. */
  startsAt?: string;
  /** True when the provider gives a date but no time. */
  dateOnly?: boolean;
  venue?: string;
  status: "upcoming" | "in-play" | "finished" | "awaiting-result" | "sample";
  score?: [number, number];
  /** One-line result for races, e.g. the winner. */
  result?: string;
  source: SourceInfo;
  /** Official competition page. */
  officialUrl: string;
};

/** A sentence computed from source data, never written by an AI. */
export type Brief = { sport: Sport; headline: string; body: string; source: SourceInfo };

export type HubData = {
  tables: StandingsTable[];
  performers: { title: string; rows: Performer[] };
  upcoming: SportEvent[];
  recent: SportEvent[];
  briefs: Brief[];
  /** Plain-language problems worth telling the visitor about. */
  issues: string[];
};
