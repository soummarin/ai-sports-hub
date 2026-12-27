"""Predict the next scheduled Grand Prix and export it for the web app.

Entrants are assumed to be the drivers of the most recent race; the schedule
does not list them. If no race is scheduled, the export says so.

Usage: python ml/predict_next.py
"""

import json
import urllib.request
from datetime import datetime, timezone

import numpy as np
import pandas as pd

from features import PRE_WEEKEND_FEATURES, build_features
from train import APP_MODEL, DATA, fit_final, per_race_probabilities

OUTPUT = APP_MODEL.with_name("f1-next-race.json")
API = "https://api.jolpi.ca/ergast/f1"


def upcoming_race(last_date: str) -> dict | None:
    now = datetime.now(timezone.utc)
    for season in (now.year, now.year + 1):
        request = urllib.request.Request(f"{API}/{season}.json", headers={"User-Agent": "f1-data-script/1.0"})
        with urllib.request.urlopen(request, timeout=30) as response:
            races = json.load(response)["MRData"]["RaceTable"]["Races"]
        for race in races:
            if race["date"] >= now.date().isoformat() and race["date"] > last_date:
                return race
    return None


def main() -> None:
    results = pd.read_csv(DATA)
    output = {"checkedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"), "dataThrough": results.date.max()}
    race = upcoming_race(results.date.max())
    if race is None:
        output["status"] = "none-scheduled"
    else:
        latest = results[results.date == results.date.max()]
        entrants = latest.assign(
            season=int(race["season"]), round=int(race["round"]), date=race["date"], race=race["raceName"],
            circuit=race["Circuit"]["circuitId"], grid=np.nan, position=np.nan, points=np.nan, detail="",
        )
        df = build_features(pd.concat([results, entrants], ignore_index=True))
        target = df[df.podium.isna()]
        chosen = json.loads(APP_MODEL.read_text())["preWeekend"]["chosen"]
        model = fit_final(df, PRE_WEEKEND_FEATURES, chosen)
        target = target.assign(p=per_race_probabilities(target, model.predict_proba(target[PRE_WEEKEND_FEATURES])[:, 1]))
        output |= {
            "status": "predicted",
            "season": int(race["season"]),
            "round": int(race["round"]),
            "race": race["raceName"],
            "date": race["date"],
            "drivers": [
                {"id": d.driver, "name": d.driver_name, "team": d.team_name, "probability": round(d.p, 3)}
                for d in target.sort_values("p", ascending=False).itertuples()
            ],
        }
    OUTPUT.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n")
    print(output["status"], output.get("race", ""))


if __name__ == "__main__":
    main()
