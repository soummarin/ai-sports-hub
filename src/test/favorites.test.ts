import { describe, expect, test } from "bun:test";
import {
  cleanFavorites,
  readCache,
  readGuest,
  reconcileFavorites,
  writeCache,
  writeGuest,
  type Favorite,
} from "../lib/favorites";

const arsenal: Favorite = { sport: "football", name: "Arsenal" };
const ferrari: Favorite = { sport: "f1", name: "Ferrari" };
const saved = { items: [ferrari], updatedAt: "2026-01-02T00:00:00Z" };

function memoryStore() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe("reconcileFavorites", () => {
  test("the cloud copy wins over guest picks", () => {
    const result = reconcileFavorites({ cloud: saved, cache: null, guest: [arsenal] });
    expect(result).toEqual({ items: [ferrari], save: false });
  });

  test("a new account adopts guest picks", () => {
    const cloud = { items: [], updatedAt: null };
    expect(reconcileFavorites({ cloud, cache: null, guest: [arsenal] })).toEqual({
      items: [arsenal],
      save: true,
    });
  });

  test("an account that cleared its list stays empty", () => {
    const cloud = { items: [], updatedAt: saved.updatedAt };
    expect(reconcileFavorites({ cloud, cache: null, guest: [arsenal] }).items).toEqual([]);
  });

  test("unsent edits are kept, unless another device saved since", () => {
    const cache = { items: [arsenal], base: saved.updatedAt, dirty: true };
    expect(reconcileFavorites({ cloud: saved, cache, guest: [] })).toEqual({
      items: [arsenal],
      save: true,
    });
    const newer = { ...saved, updatedAt: "2026-01-03T00:00:00Z" };
    expect(reconcileFavorites({ cloud: newer, cache, guest: [] }).items).toEqual([ferrari]);
  });
});

describe("local storage", () => {
  test("each account and the guest list are separate", () => {
    const store = memoryStore();
    writeGuest(store, [arsenal]);
    writeCache(store, "user-1", { items: [ferrari], base: null, dirty: false });
    expect(readCache(store, "user-1")?.items).toEqual([ferrari]);
    expect(readCache(store, "user-2")).toBeNull();
    expect(readGuest(store)).toEqual([arsenal]);
  });

  test("reads the format used by earlier versions", () => {
    const store = memoryStore();
    store.setItem(
      "ufa.favorites",
      JSON.stringify({ "football:Arsenal": true, "f1:Ferrari": false }),
    );
    expect(readGuest(store)).toEqual([arsenal]);
  });

  test("survives damaged data", () => {
    const store = memoryStore();
    store.setItem("ufa.favorites.v2", "{oops");
    expect(readGuest(store)).toEqual([]);
  });
});

test("cleanFavorites drops invalid and repeated entries", () => {
  const input = [arsenal, arsenal, { sport: "chess", name: "x" }, { sport: "f1", name: " " }, null];
  expect(cleanFavorites(input)).toEqual([arsenal]);
  expect(cleanFavorites("nope")).toEqual([]);
});
