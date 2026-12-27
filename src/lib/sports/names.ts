import type { Sport } from "./types";

export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const FILLER = new Set([
  "fc",
  "afc",
  "sc",
  "sv",
  "vfb",
  "vfl",
  "tsg",
  "1",
  "04",
  "05",
  "f1",
  "team",
]);
const ALIASES: Record<string, string> = {
  munich: "munchen",
  wolves: "wolverhampton",
  utd: "united",
};

function words(name: string) {
  const all = slugify(name)
    .split("-")
    .map((word) => ALIASES[word] ?? word);
  const useful = all.filter((word) => !FILLER.has(word));
  return useful.length ? useful : all;
}

/** "Bayern Munich" and "FC Bayern München" are the same side; the two Manchester clubs are not. */
export function sameName(a: string, b: string) {
  const [short, long] = [words(a), words(b)].sort((x, y) => x.length - y.length) as [
    string[],
    string[],
  ];
  return short.length > 0 && short.every((word) => long.includes(word));
}

export function isFavoriteName(
  favorites: readonly { sport: Sport; name: string }[],
  sport: Sport,
  ...names: (string | undefined)[]
) {
  return favorites.some(
    (favorite) =>
      favorite.sport === sport && names.some((name) => name && sameName(favorite.name, name)),
  );
}
