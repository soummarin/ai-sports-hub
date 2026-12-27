import { describe, expect, test } from "bun:test";
import { alertKey, alertStatus, involvesFavorite } from "../lib/notification-utils";
import { DEMO_SOURCE } from "../lib/sports/demo";
import type { SportEvent } from "../lib/sports/types";

const now = Date.parse("2026-12-20T12:00:00Z");
const event: SportEvent = {
  id: "pl-1",
  sport: "football",
  league: "Premier League",
  title: "Arsenal vs Manchester City",
  sides: ["Arsenal", "Manchester City"],
  startsAt: "2026-12-20T15:00:00Z",
  status: "upcoming",
  source: DEMO_SOURCE,
  officialUrl: "https://www.premierleague.com",
};

describe("event alerts", () => {
  test("matches the followed club only", () => {
    expect(involvesFavorite([{ sport: "football", name: "Arsenal" }], event)).toBe(true);
    expect(involvesFavorite([{ sport: "football", name: "Manchester United" }], event)).toBe(false);
  });

  test("covers the day before kick-off and matches in play", () => {
    expect(alertStatus(event, now)).toBe("upcoming");
    expect(alertStatus(event, now - 48 * 3_600_000)).toBeNull();
    expect(alertStatus({ ...event, status: "in-play" }, now)).toBe("live");
    expect(alertStatus({ ...event, status: "finished" }, now)).toBeNull();
    expect(alertStatus({ ...event, status: "sample" }, now)).toBeNull();
  });

  test("keeps one identity per event and stage", () => {
    expect(alertKey("pl-1", "live")).toBe(alertKey("pl-1", "live"));
    expect(alertKey("pl-1", "live")).not.toBe(alertKey("pl-1", "upcoming"));
  });
});
