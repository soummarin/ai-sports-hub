"""Run with: python -m unittest discover -s ml"""

import unittest

import pandas as pd

from features import POST_QUALIFYING_FEATURES, PRE_WEEKEND_FEATURES, build_features
from train import DATA, TEST, TRAIN, VALIDATION


class FeatureTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.results = pd.read_csv(DATA).query("season >= 2018 and season <= 2020").reset_index(drop=True)
        cls.features = build_features(cls.results)

    def test_changing_a_result_never_changes_that_race_or_earlier_ones(self):
        target = (self.results.season == 2019) & (self.results["round"] == 10)
        tampered = self.results.copy()
        later = (tampered.season > 2019) | ((tampered.season == 2019) & (tampered["round"] >= 10))
        tampered.loc[later, "position"] = tampered.loc[later, "position"].values[::-1]
        tampered.loc[later, ["points", "detail"]] = [0, "Engine"]
        rebuilt = build_features(tampered)
        columns = PRE_WEEKEND_FEATURES
        pd.testing.assert_frame_equal(self.features.loc[~later | target, columns], rebuilt.loc[~later | target, columns])
        self.assertFalse(self.features.loc[later & ~target, columns].equals(rebuilt.loc[later & ~target, columns]))

    def test_first_race_has_only_neutral_history(self):
        first = self.features[(self.features.season == 2018) & (self.features["round"] == 1)]
        self.assertTrue((first.driver_form == 14.0).all())
        self.assertTrue((first.championship_share == 0).all())

    def test_no_missing_values(self):
        self.assertFalse(self.features[POST_QUALIFYING_FEATURES].isna().any().any())

    def test_splits_are_chronological_and_disjoint(self):
        self.assertLess(TRAIN[1], VALIDATION[0])
        self.assertLess(VALIDATION[1], TEST[0])


if __name__ == "__main__":
    unittest.main()
