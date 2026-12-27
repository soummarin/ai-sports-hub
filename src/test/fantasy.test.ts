import { test } from "bun:test";
import assert from "node:assert/strict";
import { fantasyDraftSchema } from "../lib/fantasy";

const id = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
const player = { id, name: "Test Player", position: "MID" };
test("draft saves selections and captain without introducing points", () => {
  const saved = fantasyDraftSchema.parse({
    name: "My squad",
    roster: [player],
    captainId: id,
    points: 999,
  });
  assert.equal(saved.captainId, id);
  assert.equal(saved.roster.length, 1);
  assert.equal("points" in saved, false);
});
test("captain must belong to squad", () => {
  assert.equal(
    fantasyDraftSchema.safeParse({ name: "My squad", roster: [player], captainId: other }).success,
    false,
  );
});
test("duplicate selections are rejected", () => {
  assert.equal(
    fantasyDraftSchema.safeParse({
      name: "My squad",
      roster: [player, { ...player, id: other, name: " test player " }],
      captainId: id,
    }).success,
    false,
  );
});
test("empty draft has no captain", () => {
  assert.equal(
    fantasyDraftSchema.safeParse({ name: "My squad", roster: [], captainId: null }).success,
    true,
  );
  assert.equal(
    fantasyDraftSchema.safeParse({ name: "My squad", roster: [], captainId: id }).success,
    false,
  );
});
test("planning roster is limited to fifteen unique players", () => {
  const roster = Array.from({ length: 16 }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    name: `Player ${i + 1}`,
    position: "MID",
  }));
  assert.equal(
    fantasyDraftSchema.safeParse({ name: "My squad", roster: roster.slice(0, 15), captainId: id })
      .success,
    true,
  );
  assert.equal(
    fantasyDraftSchema.safeParse({ name: "My squad", roster, captainId: id }).success,
    false,
  );
});
