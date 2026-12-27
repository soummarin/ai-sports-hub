import type { Sport } from "./sports/types";

export const sportMeta: Record<Sport, { label: string; tagline: string }> = {
  football: { label: "Football", tagline: "Real tables & fixtures" },
  f1: { label: "Formula 1", tagline: "Real data & ML model" },
  nba: { label: "NBA", tagline: "Demo hub" },
  ufc: { label: "UFC", tagline: "Demo hub" },
};

/** Names offered when picking favorites. */
export const favoriteOptions: Record<Sport, string[]> = {
  football: [
    "Real Madrid",
    "Barcelona",
    "Manchester City",
    "Arsenal",
    "Liverpool",
    "PSG",
    "Bayern Munich",
    "Borussia Dortmund",
    "Bayer Leverkusen",
    "Inter Milan",
  ],
  f1: [
    "Max Verstappen",
    "Lewis Hamilton",
    "Charles Leclerc",
    "Lando Norris",
    "Oscar Piastri",
    "George Russell",
    "Red Bull",
    "Ferrari",
    "McLaren",
    "Mercedes",
  ],
  nba: [
    "Lakers",
    "Celtics",
    "Warriors",
    "Nuggets",
    "Bucks",
    "Heat",
    "76ers",
    "Knicks",
    "LeBron James",
    "Stephen Curry",
    "Nikola Jokić",
  ],
  ufc: [
    "Alex Pereira",
    "Islam Makhachev",
    "Jon Jones",
    "Ilia Topuria",
    "Sean O'Malley",
    "Dustin Poirier",
  ],
};
