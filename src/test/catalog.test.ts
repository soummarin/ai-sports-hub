import { expect, test } from "bun:test";
import model from "../data/f1-model.json";
import { debates, picks } from "../lib/catalog";
import { debateSplit, groupTotals } from "../lib/community";

test("vote percentages come from counted votes", () => {
  const totals = groupTotals([
    { catalog_id: "debate-0", choice: "a", votes: 2 },
    { catalog_id: "debate-0", choice: "b", votes: 1 },
  ]);
  expect(debateSplit(totals["debate-0"])).toEqual({ pctA: 67, pctB: 33, total: 3 });
  expect(debateSplit({})).toBeNull();
});

test("catalog ids are unique and stable", () => {
  expect(picks.map((p) => p.id)).toEqual(picks.map((_, i) => `prediction-${i}` as const));
  expect(debates.map((d) => d.id)).toEqual(debates.map((_, i) => `debate-${i}` as const));
});

test("published backtest reproduces the published top-3 score", () => {
  let right = 0;
  let places = 0;
  for (const race of model.backtest) {
    const top = [...race.drivers].sort((a, b) => b.preWeekend - a.preWeekend).slice(0, 3);
    right += top.filter((d) => d.finished <= 3).length;
    places += 3;
  }
  expect(model.backtest.length).toBe(model.splits.test.races);
  expect(right / places).toBeCloseTo(model.preWeekend.test.top3Precision, 3);
});
