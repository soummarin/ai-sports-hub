"""Download the public Jolpica F1 dump and reduce it to one tidy CSV.

One row per driver per Grand Prix since 2010. Sprint races are left out because
they award different points and are not what the model predicts.

Usage: python ml/prepare_data.py [--dump path/to/dump.zip]
"""

import argparse
import io
import urllib.request
import zipfile
from pathlib import Path

import pandas as pd

DUMP_URL = "https://api.jolpi.ca/data/dumps/download/delayed/?dump_type=csv"
OUTPUT = Path(__file__).parent / "data" / "f1_results.csv"
FIRST_SEASON = 2010


def load_tables(archive: zipfile.ZipFile) -> dict[str, pd.DataFrame]:
    names = ["sessionentry", "session", "round", "roundentry", "teamdriver", "team", "driver", "season", "circuit"]
    return {n: pd.read_csv(archive.open(f"formula_one_{n}.csv"), low_memory=False) for n in names}


def tidy(t: dict[str, pd.DataFrame]) -> pd.DataFrame:
    races = t["session"].query("type == 'R'")[["id", "round_id"]].rename(columns={"id": "session_id"})
    rounds = t["round"][["id", "number", "name", "date", "season_id", "circuit_id"]].rename(
        columns={"id": "round_id", "number": "round", "name": "race"}
    )
    seasons = t["season"][["id", "year"]].rename(columns={"id": "season_id", "year": "season"})
    circuits = t["circuit"][["id", "reference"]].rename(columns={"id": "circuit_id", "reference": "circuit"})
    entries = t["roundentry"][["id", "team_driver_id"]].rename(columns={"id": "round_entry_id"})
    team_driver = t["teamdriver"][["id", "driver_id", "team_id"]].rename(columns={"id": "team_driver_id"})
    drivers = t["driver"][["id", "reference", "forename", "surname"]].rename(
        columns={"id": "driver_id", "reference": "driver"}
    )
    teams = t["team"][["id", "reference", "name"]].rename(
        columns={"id": "team_id", "reference": "team", "name": "team_name"}
    )
    df = (
        t["sessionentry"][["session_id", "round_entry_id", "grid", "position", "points", "detail"]]
        .merge(races, on="session_id")
        .merge(rounds, on="round_id")
        .merge(seasons, on="season_id")
        .merge(circuits, on="circuit_id")
        .merge(entries, on="round_entry_id")
        .merge(team_driver, on="team_driver_id")
        .merge(drivers, on="driver_id")
        .merge(teams, on="team_id")
    )
    df = df[df["season"] >= FIRST_SEASON].copy()
    df[["round", "grid", "position"]] = df[["round", "grid", "position"]].astype(int)
    df["driver_name"] = df["forename"] + " " + df["surname"]
    columns = [
        "season", "round", "date", "race", "circuit", "driver", "driver_name",
        "team", "team_name", "grid", "position", "points", "detail",
    ]
    return df[columns].sort_values(["season", "round", "position"]).reset_index(drop=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dump", type=Path, help="use an already downloaded dump")
    args = parser.parse_args()
    if args.dump:
        payload = args.dump.read_bytes()
    else:
        request = urllib.request.Request(DUMP_URL, headers={"User-Agent": "f1-data-script/1.0"})
        with urllib.request.urlopen(request, timeout=120) as response:
            payload = response.read()
    df = tidy(load_tables(zipfile.ZipFile(io.BytesIO(payload))))
    OUTPUT.parent.mkdir(exist_ok=True)
    df.to_csv(OUTPUT, index=False)
    print(f"{len(df)} rows, {df.groupby(['season', 'round']).ngroups} races, last race {df['date'].max()}")


if __name__ == "__main__":
    main()
