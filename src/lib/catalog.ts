import type { Sport } from "./sports/types";

/**
 * Community questions. Each id matches a row in the ranking_catalog table and
 * must never be changed or reused, because saved selections point at it.
 */
export type Pick = { id: `prediction-${number}`; sport: Sport; label: string; title: string };
export type Debate = {
  id: `debate-${number}`;
  slug: string;
  sport: Sport;
  title: string;
  a: string;
  b: string;
};

export const picks: Pick[] = [
  { id: "prediction-0", sport: "ufc", label: "UFC", title: "Pereira via KO in Round 2 vs Hill" },
  { id: "prediction-1", sport: "nba", label: "NBA", title: "Celtics cover -7.5 spread vs Heat" },
  { id: "prediction-2", sport: "f1", label: "Formula 1", title: "Verstappen takes pole position" },
  {
    id: "prediction-3",
    sport: "football",
    label: "Premier League",
    title: "Both teams to score — Liverpool vs Spurs",
  },
  {
    id: "prediction-4",
    sport: "football",
    label: "La Liga",
    title: "Bellingham anytime goalscorer",
  },
  {
    id: "prediction-5",
    sport: "ufc",
    label: "UFC",
    title: "Fight ends in distance — Holloway vs Allen",
  },
  {
    id: "prediction-6",
    sport: "nba",
    label: "NBA",
    title: "Jokić triple-double (rebounds & assists)",
  },
  {
    id: "prediction-7",
    sport: "f1",
    label: "Formula 1",
    title: "McLaren P2 in constructors by season end",
  },
];

export const debates: Debate[] = [
  {
    id: "debate-0",
    slug: "0",
    sport: "football",
    title: "Messi vs Ronaldo — peak season impact",
    a: "Messi",
    b: "Ronaldo",
  },
  {
    id: "debate-1",
    slug: "1",
    sport: "f1",
    title: "Hamilton vs Verstappen — best wet driver?",
    a: "Hamilton",
    b: "Verstappen",
  },
  {
    id: "debate-2",
    slug: "2",
    sport: "nba",
    title: "Jordan vs LeBron — career resume",
    a: "Jordan",
    b: "LeBron",
  },
  {
    id: "debate-3",
    slug: "3",
    sport: "ufc",
    title: "Khabib vs Jon Jones — pound-for-pound GOAT",
    a: "Khabib",
    b: "Jones",
  },
];
