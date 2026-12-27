"""Train and evaluate the F1 podium model, then export it for the web app.

Splits are by season, never random:
  train 2012-2022 -> choose settings on 2023-2024 -> report once on 2025-2026.

Usage: python ml/train.py
"""

import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, log_loss, roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from features import FEATURE_LABELS, POST_QUALIFYING_FEATURES, PRE_WEEKEND_FEATURES, build_features

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data" / "f1_results.csv"
REPORT = ROOT / "report.json"
APP_MODEL = ROOT.parent / "src" / "data" / "f1-model.json"

# 2010-2011 only warm up the rolling features.
TRAIN, VALIDATION, TEST = (2012, 2022), (2023, 2024), (2025, 2026)
C_GRID = [0.01, 0.03, 0.1, 0.3, 1.0]
SEED = 7


def between(df: pd.DataFrame, seasons: tuple[int, int]) -> pd.DataFrame:
    return df[df.season.between(*seasons)]


def logistic(c: float):
    return make_pipeline(StandardScaler(), LogisticRegression(C=c, max_iter=1000))


def boosting():
    return HistGradientBoostingClassifier(
        learning_rate=0.05, max_iter=150, max_leaf_nodes=8, min_samples_leaf=40, random_state=SEED
    )


def per_race_probabilities(df: pd.DataFrame, raw: np.ndarray) -> np.ndarray:
    """Scale each race so its probabilities add up to the three podium places."""
    scaled = pd.Series(raw, index=df.index)
    keys = [df.season, df["round"]]
    # Capping at 0.98 can leave a little mass over, so repeat until it settles.
    for _ in range(20):
        scaled = (scaled * 3 / scaled.groupby(keys).transform("sum")).clip(1e-4, 0.98)
    return scaled.to_numpy()


def top3_hits(df: pd.DataFrame, score: np.ndarray) -> float:
    """Average share of the real podium found in the three highest scores."""
    ranked = df.assign(score=score).sort_values("score", ascending=False, kind="stable")
    return float(ranked.groupby(["season", "round"]).head(3).podium.mean())


def scores(df: pd.DataFrame, probability: np.ndarray) -> dict[str, float]:
    return {
        "logLoss": round(float(log_loss(df.podium, probability)), 4),
        "brier": round(float(brier_score_loss(df.podium, probability)), 4),
        "rocAuc": round(float(roc_auc_score(df.podium, probability)), 4),
        "top3Precision": round(top3_hits(df, probability), 4),
    }


def calibration(df: pd.DataFrame, probability: np.ndarray) -> list[dict]:
    edges = [0, 0.05, 0.15, 0.3, 0.5, 0.7, 1.0]
    bins = pd.cut(probability, edges, include_lowest=True)
    table = pd.DataFrame({"p": probability, "y": df.podium.to_numpy(), "bin": bins})
    return [
        {
            "range": f"{int(b.left * 100) if b.left > 0 else 0}-{int(b.right * 100)}%",
            "predicted": round(float(g.p.mean()), 3),
            "observed": round(float(g.y.mean()), 3),
            "count": len(g),
        }
        for b, g in table.groupby("bin", observed=True)
    ]


def select_and_test(df: pd.DataFrame, features: list[str]) -> dict:
    train, validation, test = (between(df, s) for s in (TRAIN, VALIDATION, TEST))
    candidates = {f"logistic C={c}": (lambda c=c: logistic(c)) for c in C_GRID}
    candidates["gradient boosting"] = boosting
    on_validation = {}
    for name, make in candidates.items():
        model = make().fit(train[features], train.podium)
        p = per_race_probabilities(validation, model.predict_proba(validation[features])[:, 1])
        on_validation[name] = scores(validation, p)
    chosen = min(on_validation, key=lambda name: on_validation[name]["logLoss"])

    # Refit on everything before the test seasons, then look at them once.
    before_test = pd.concat([train, validation])
    model = candidates[chosen]().fit(before_test[features], before_test.podium)
    probability = per_race_probabilities(test, model.predict_proba(test[features])[:, 1])
    return {
        "model": model,
        "chosen": chosen,
        "validation": on_validation,
        "test": scores(test, probability),
        "testBySeason": {
            str(season): scores(part, probability[(test.season == season).to_numpy()])
            for season, part in test.groupby("season")
        },
        "calibration": calibration(test, probability),
        "probability": pd.Series(probability, index=test.index),
    }


def baselines(df: pd.DataFrame) -> dict[str, dict]:
    before_test, test = between(df, (TRAIN[0], VALIDATION[1])), between(df, TEST)
    field = test.groupby(["season", "round"]).podium.transform("size")
    out = {"Same chance for every driver": {**scores(test, (3 / field).to_numpy())}}
    # Ties make "top 3" meaningless for a constant score; use its expected value.
    out["Same chance for every driver"]["top3Precision"] = round(float((3 / field).mean()), 4)
    for name, column, sign in [
        ("Championship order only", "championship_share", 1),
        ("Grid order only (after qualifying)", "grid", -1),
    ]:
        model = logistic(1.0).fit(before_test[[column]], before_test.podium)
        p = per_race_probabilities(test, model.predict_proba(test[[column]])[:, 1])
        out[name] = {**scores(test, p), "top3Precision": round(top3_hits(test, sign * test[column].to_numpy()), 4)}
    return out


def coefficients(model, features: list[str]) -> list[dict]:
    if not hasattr(model, "named_steps"):
        return []
    values = model.named_steps["logisticregression"].coef_[0]
    pairs = sorted(zip(features, values), key=lambda pair: -abs(pair[1]))
    return [{"feature": f, "label": FEATURE_LABELS[f], "weight": round(float(w), 3)} for f, w in pairs]


def backtest(test: pd.DataFrame, pre: pd.Series, post: pd.Series) -> list[dict]:
    races = []
    for (season, rnd), race in test.groupby(["season", "round"]):
        race = race.assign(pre=pre.loc[race.index], post=post.loc[race.index])
        shown = race[(race.podium == 1) | race.pre.rank(ascending=False).le(6)]
        races.append(
            {
                "season": int(season),
                "round": int(rnd),
                "race": race.race.iloc[0],
                "date": race.date.iloc[0],
                "drivers": [
                    {
                        "id": d.driver,
                        "name": d.driver_name,
                        "team": d.team_name,
                        "preWeekend": round(d.pre, 3),
                        "postQualifying": round(d.post, 3),
                        "finished": int(d.position),
                    }
                    for d in shown.sort_values("pre", ascending=False).itertuples()
                ],
            }
        )
    return races


def fit_final(df: pd.DataFrame, features: list[str], chosen: str):
    """Model for races that have not happened yet: every known season, same settings."""
    model = boosting() if chosen == "gradient boosting" else logistic(float(chosen.split("=")[1]))
    known = df[(df.season >= TRAIN[0]) & df.podium.notna()]
    return model.fit(known[features], known.podium)


def run() -> dict:
    df = build_features(pd.read_csv(DATA))
    pre = select_and_test(df, PRE_WEEKEND_FEATURES)
    post = select_and_test(df, POST_QUALIFYING_FEATURES)
    test = between(df, TEST)

    def public(result: dict, features: list[str]) -> dict:
        keep = ("chosen", "validation", "test", "testBySeason", "calibration")
        return {**{k: result[k] for k in keep}, "coefficients": coefficients(result["model"], features)}

    return {
        "target": "Driver finishes in the top three of a Grand Prix",
        "source": "Jolpica F1 data dump (CC BY-NC-SA 4.0)",
        "dataThrough": str(df.date.max()),
        "splits": {
            name: {"seasons": f"{s[0]}-{s[1]}", "races": int(between(df, s).groupby(["season", "round"]).ngroups), "rows": len(between(df, s))}
            for name, s in [("train", TRAIN), ("validation", VALIDATION), ("test", TEST)]
        },
        "preWeekend": public(pre, PRE_WEEKEND_FEATURES),
        "postQualifying": public(post, POST_QUALIFYING_FEATURES),
        "baselines": baselines(df),
        "backtest": backtest(test, pre["probability"], post["probability"]),
    }


def main() -> None:
    report = run()
    APP_MODEL.parent.mkdir(exist_ok=True)
    APP_MODEL.write_text(json.dumps(report, ensure_ascii=False, separators=(",", ":")) + "\n")
    REPORT.write_text(json.dumps({k: v for k, v in report.items() if k != "backtest"}, ensure_ascii=False, indent=2) + "\n")
    for name in ("preWeekend", "postQualifying"):
        print(name, report[name]["chosen"], report[name]["test"])
    for name, value in report["baselines"].items():
        print("baseline:", name, value)


if __name__ == "__main__":
    main()
