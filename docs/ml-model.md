# F1 podium model

**Question:** how likely is each driver to finish in the top three of a Grand Prix?

There are two versions. One uses only what is known before the weekend. The other also knows the starting grid.

## Data

`ml/data/f1_results.csv` holds 7,417 results from 352 races between 2010 and 6 December 2026, taken from the Jolpica F1 data dump. The 2010 and 2011 seasons only fill in history for the first features.

## Features

- Driver: average finish and grid slot over 5 races, podium and retirement rate over 10 races, average finish on the last 3 visits to the circuit
- Team: average finish over 5 races and podiums per car over 10 races, carried over when a team is renamed
- Championship: points as a share of the leader's
- After qualifying only: starting grid slot

## Avoiding leakage

Races are replayed in date order. A race is added to the history only after its features have been calculated. `ml/test_features.py` checks that changing a race's result does not change its own features or any earlier ones.

Seasons are split by date, never at random:

| Split      | Seasons   | Races | Used for           |
| ---------- | --------- | ----- | ------------------ |
| Train      | 2012–2022 | 221   | Fitting            |
| Validation | 2023–2024 | 46    | Choosing the model |
| Test       | 2025–2026 | 47    | Final scores       |

Five regularisation strengths of logistic regression and one gradient boosting model were compared on validation log loss. Logistic regression with C = 1.0 won, was refitted on train and validation together, and was then scored on the test seasons. Each race's probabilities are scaled to add up to three.

## Results on the test seasons

| Method                    | Log loss | Brier | ROC AUC | Top-3 picks right |
| ------------------------- | -------- | ----- | ------- | ----------------- |
| Model, before the weekend | 0.245    | 0.079 | 0.914   | 58.2%             |
| Championship order        | 0.260    | 0.082 | 0.906   | 58.2%             |
| Same chance for everyone  | 0.410    | 0.123 | 0.515   | 14.3%             |
| Model, after qualifying   | 0.215    | 0.066 | 0.937   | 66.7%             |
| Grid order                | 0.233    | 0.065 | 0.924   | 67.4%             |

- **Before the weekend**, the model gives better probabilities than championship order but picks the podium exactly as often.
- **After qualifying**, it wins on log loss and ROC AUC, and is slightly behind grid order on Brier score and top-3 picks.
- It did better in 2025 (65.3% before the weekend) than in 2026 (50.7%), the first year of new technical rules.
- Before the weekend it is too confident about favourites. Drivers it gave 70–100% averaged 80% predicted and 67% observed, from 39 cases.

All figures, including validation scores and calibration, are in `ml/report.json`.

## Limits

- 47 test races is a small sample, so gaps of a point or two in top-3 picks mean little.
- It knows nothing about weather, car upgrades, penalties, practice pace or driver changes.
- It assumes the drivers in the last race also enter the next one.
- Inputs overlap, so individual weights are not causes.
- This is for learning, not betting.

## Run it again

```sh
pip install -r ml/requirements.txt
python ml/prepare_data.py   # download and rebuild the CSV
python ml/train.py          # train, evaluate, write src/data/f1-model.json
python ml/predict_next.py   # predict the next scheduled race, if there is one
python -m unittest discover -s ml
```

The app reads the saved JSON and does not train anything. To show a prediction for a new race, run these steps again and rebuild. When this was last run, the 2027 calendar had not been published, so the app shows that there is no race to predict.
