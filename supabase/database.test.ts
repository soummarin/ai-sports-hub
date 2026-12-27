import { beforeAll, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { debates, picks } from "../src/lib/catalog";

/** Runs every migration in an in-process Postgres. No remote database is involved. */
const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const db = new PGlite();

async function as<T>(user: string | null, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query("SELECT set_config('request.uid', $1, true)", [user ?? ""]);
    await tx.exec(`SET LOCAL ROLE ${user ? "authenticated" : "anon"}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}

beforeAll(async () => {
  // The parts of a Supabase project the migrations rely on.
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO anon, authenticated;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.uid', true), '')::uuid $$;
    CREATE PUBLICATION supabase_realtime;
    INSERT INTO auth.users VALUES ('${ALICE}'), ('${BOB}');
  `);
  const folder = join(import.meta.dir, "migrations");
  for (const file of readdirSync(folder).sort()) {
    await db.exec(readFileSync(join(folder, file), "utf8"));
  }
  for (const user of [ALICE, BOB])
    await as(user, "INSERT INTO ranking_members (user_id) VALUES ($1)", [user]);
}, 30_000);

const vote = (user: string, id: string, choice: string) =>
  as(user, "INSERT INTO ranking_entries (user_id, catalog_id, choice) VALUES ($1, $2, $3)", [
    user,
    id,
    choice,
  ]);

describe("community ranking", () => {
  test("the app catalog matches the database", async () => {
    const rows = await as<{ id: string; sport: string; title: string }>(
      ALICE,
      "SELECT id, sport, title FROM ranking_catalog ORDER BY id",
    );
    const app = [...picks, ...debates]
      .map(({ id, sport, title }) => ({ id: id as string, sport: sport as string, title }))
      .sort((a, b) => a.id.localeCompare(b.id));
    expect(rows).toEqual(app);
  });

  test("handles are generated and cannot be chosen", async () => {
    const [row] = await as<{ handle: string }>(ALICE, "SELECT handle FROM ranking_members");
    expect(row?.handle).toMatch(/^fan_[0-9a-f]{32}$/);
    await expect(
      as(ALICE, "INSERT INTO ranking_members (user_id, handle) VALUES ($1, 'Champion')", [ALICE]),
    ).rejects.toThrow("permission denied");
  });

  test("points come from unique entries only", async () => {
    await vote(ALICE, "debate-0", "a");
    await vote(ALICE, "prediction-0", "agree");
    await vote(BOB, "debate-0", "b");
    await expect(vote(ALICE, "debate-0", "b")).rejects.toThrow("duplicate");
    await expect(vote(ALICE, "debate-99", "a")).rejects.toThrow("Invalid selection");
    await expect(vote(ALICE, "debate-1", "agree")).rejects.toThrow("Invalid selection");
    const [row] = await as<{ score: number }>(
      ALICE,
      "SELECT score FROM ranking_scores WHERE user_id = $1 AND sport = 'all'",
      [ALICE],
    );
    expect(row?.score).toBe(2);
  });

  test("scores and other people's votes cannot be written", async () => {
    await expect(as(ALICE, "UPDATE ranking_scores SET score = 999")).rejects.toThrow(
      "permission denied",
    );
    await expect(
      as(
        ALICE,
        "INSERT INTO ranking_entries (user_id, catalog_id, choice) VALUES ($1, 'debate-2', 'a')",
        [BOB],
      ),
    ).rejects.toThrow("row-level security");
  });

  test("totals are public, individual votes are not", async () => {
    const totals = await as(
      null,
      "SELECT choice, votes::int FROM get_community_totals() WHERE catalog_id = 'debate-0' ORDER BY choice",
    );
    expect(totals).toEqual([
      { choice: "a", votes: 1 },
      { choice: "b", votes: 1 },
    ]);
    await expect(as(null, "SELECT * FROM ranking_entries")).rejects.toThrow("permission denied");
    const seen = await as<{ user_id: string }>(BOB, "SELECT user_id FROM ranking_entries");
    expect(seen.every((r) => r.user_id === BOB)).toBe(true);
  });
});

describe("private data", () => {
  test("favorites, drafts and alerts are visible to their owner only", async () => {
    await as(ALICE, "INSERT INTO user_favorites (user_id, items) VALUES ($1, '[]')", [ALICE]);
    await as(ALICE, "INSERT INTO fantasy_drafts (user_id, name) VALUES ($1, 'My squad')", [ALICE]);
    await as(
      ALICE,
      `INSERT INTO notifications (user_id, dedupe_key, kind, title, message, sport, home_team, away_team, action_url)
       VALUES ($1, 'k', 'match_live', 't', 'm', 'f1', 'h', 'a', 'https://example.com')`,
      [ALICE],
    );
    for (const table of ["user_favorites", "fantasy_drafts", "notifications"]) {
      expect(await as(ALICE, `SELECT 1 FROM ${table}`)).toHaveLength(1);
      expect(await as(BOB, `SELECT 1 FROM ${table}`)).toHaveLength(0);
    }
    await expect(
      as(BOB, "INSERT INTO user_favorites (user_id) VALUES ($1)", [ALICE]),
    ).rejects.toThrow("row-level security");
  });

  test("a captain from outside the squad is refused", async () => {
    await expect(
      as(BOB, "INSERT INTO fantasy_drafts (user_id, name, captain_id) VALUES ($1, 'Squad', $1)", [
        BOB,
      ]),
    ).rejects.toThrow("valid_roster");
  });
});
