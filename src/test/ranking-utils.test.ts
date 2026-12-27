import { test } from "bun:test";
import assert from "node:assert/strict";
import { participationPoints } from "../lib/ranking-utils.ts";
test("participation gives one point per recorded prediction or unique vote", () => {
  assert.equal(participationPoints(3, 2), 5);
  assert.equal(participationPoints(0, 0), 0);
});
