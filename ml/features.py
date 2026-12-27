"""Pre-race features for the F1 podium model.

Races are replayed in date order. Every feature for a race is read from the
history *before* that race's result is added to it, so a row can never see its
own outcome or anything later. `test_features.py` checks this property.
"""

from collections import defaultdict

import numpy as np
import pandas as pd

# Known before the race weekend starts.
PRE_WEEKEND_FEATURES = [
    "driver_form",
    "driver_podium_rate",
    "driver_grid_form",
    "driver_retirement_rate",
    "team_form",
    "team_podium_rate",
    "championship_share",
    "circuit_form",
]
# Known only after qualifying.
POST_QUALIFYING_FEATURES = [*PRE_WEEKEND_FEATURES, "grid"]

FEATURE_LABELS = {
    "driver_form": "Driver: average finish, last 5 races",
    "driver_podium_rate": "Driver: podium rate, last 10 races",
    "driver_grid_form": "Driver: average grid slot, last 5 races",
    "driver_retirement_rate": "Driver: retirement rate, last 10 races",
    "team_form": "Team: average finish, last 5 races",
    "team_podium_rate": "Team: podiums per car, last 10 races",
    "championship_share": "Season points as a share of the leader's",
    "circuit_form": "Driver: average finish at this circuit, last 3 visits",
    "grid": "Starting grid slot",
}

# Teams that changed name but kept the same entry inherit its history.
TEAM_LINEAGE = {
    "force_india": "aston_martin",
    "racing_point": "aston_martin",
    "toro_rosso": "rb",
    "alphatauri": "rb",
    "alfa": "sauber",
    "audi": "sauber",
    "lotus_f1": "alpine",
    "renault": "alpine",
    "lotus_racing": "caterham",
    "virgin": "manor",
    "marussia": "manor",
}

# Used when a driver or team has no history: a back-of-the-midfield guess.
NEUTRAL_FINISH = 14.0


def _tail_mean(values: list[float], n: int, default: float) -> float:
    return float(np.mean(values[-n:])) if values else default


def is_retirement(detail: str) -> bool:
    text = str(detail)
    return not (text == "Finished" or text == "Lapped" or text.startswith("+"))


def build_features(results: pd.DataFrame) -> pd.DataFrame:
    """Return one feature row per input row. Unraced rows may have NaN results."""
    finishes, podiums, grids, retirements = (defaultdict(list) for _ in range(4))
    team_finishes, team_podiums = defaultdict(list), defaultdict(list)
    circuit_finishes = defaultdict(list)
    points: dict[str, float] = defaultdict(float)
    last_season_share: dict[str, float] = {}
    current_season = None
    rows = []

    ordered = results.sort_values(["season", "round"], kind="stable")
    for (season, _), race in ordered.groupby(["season", "round"], sort=True):
        if season != current_season:
            leader = max(points.values(), default=0.0)
            last_season_share = {d: p / leader for d, p in points.items()} if leader else {}
            points = defaultdict(float)
            current_season = season
        leader = max(points.values(), default=0.0)

        for entry in race.itertuples():
            team = TEAM_LINEAGE.get(entry.team, entry.team)
            form = _tail_mean(finishes[entry.driver], 5, NEUTRAL_FINISH)
            share = points[entry.driver] / leader if leader else last_season_share.get(entry.driver, 0.0)
            # A zero grid slot means a pit-lane start, which is effectively last.
            grid = entry.grid if pd.isna(entry.grid) or entry.grid > 0 else len(race)
            rows.append(
                {
                    "index": entry.Index,
                    "driver_form": form,
                    "driver_podium_rate": _tail_mean(podiums[entry.driver], 10, 0.0),
                    "driver_grid_form": _tail_mean(grids[entry.driver], 5, NEUTRAL_FINISH),
                    "driver_retirement_rate": _tail_mean(retirements[entry.driver], 10, 0.15),
                    # Two cars per race, so 10 entries are five races.
                    "team_form": _tail_mean(team_finishes[team], 10, NEUTRAL_FINISH),
                    "team_podium_rate": _tail_mean(team_podiums[team], 20, 0.0),
                    "championship_share": share,
                    "circuit_form": _tail_mean(circuit_finishes[(entry.driver, entry.circuit)], 3, form),
                    "grid": grid,
                    "podium": float(entry.position <= 3) if pd.notna(entry.position) else np.nan,
                }
            )

        # Only now does this race become history.
        for entry in race.itertuples():
            if pd.isna(entry.position):
                continue
            team = TEAM_LINEAGE.get(entry.team, entry.team)
            podium = float(entry.position <= 3)
            finishes[entry.driver].append(entry.position)
            podiums[entry.driver].append(podium)
            grids[entry.driver].append(entry.grid if entry.grid > 0 else len(race))
            retirements[entry.driver].append(float(is_retirement(entry.detail)))
            team_finishes[team].append(entry.position)
            team_podiums[team].append(podium)
            circuit_finishes[(entry.driver, entry.circuit)].append(entry.position)
            points[entry.driver] += entry.points

    features = pd.DataFrame(rows).set_index("index")
    return results.join(features.drop(columns="grid")).assign(grid=features["grid"])
