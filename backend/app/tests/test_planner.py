"""Planner contract: tag-filtered meals, conflicts fall back, pure function."""
from unittest import TestCase

from app.planner import plan_day


def state(**over):
    base = dict(watch="aktual", alert=False, ldl_high=False, glucose="",
                hba1c="", lipids="", hdl_low=False, kidney="", anemia="",
                liver="", bp_high=False, lab_age="missing", flag_count=0,
                max_severity=0.0)
    base.update(over)
    return base


class PlannerTest(TestCase):
    def test_diabetes_filters_sugar(self):
        plan = plan_day(state(glucose="high", hba1c="high"), seed=7)
        self.assertIn("Sarapan:", plan["meals"])
        self.assertIn("Makan siang:", plan["meals"])
        self.assertIn("Makan malam:", plan["meals"])
        self.assertIn("terukur", plan["meals"])
        self.assertNotIn("minuman manis", plan["meals"].split("Batasi")[0])

    def test_clean_state_has_no_restrictions(self):
        plan = plan_day(state(), seed=7)
        self.assertIn("Sarapan:", plan["meals"])
        self.assertNotIn("Pilih karbohidrat porsi terukur", plan["meals"])
        self.assertNotIn("Batasi", plan["meals"])

    def test_kidney_anemia_conflict_falls_back(self):
        plan = plan_day(state(kidney="high", anemia="high"), seed=7)
        self.assertTrue(plan["conflict"])
        self.assertIn("anjuran dokter", plan["meals"])

    def test_allergies_excluded(self):
        plan = plan_day(state(), seed=7, avoid=["fish-allergy"])
        self.assertNotIn("pepes ikan", plan["meals"])
        self.assertNotIn("ikan bakar", plan["meals"])

    def test_same_seed_same_plan(self):
        first = plan_day(state(glucose="high"), seed=42)
        second = plan_day(state(glucose="high"), seed=42)
        self.assertEqual(first["meals"], second["meals"])
        self.assertEqual(first["habits"], second["habits"])

    def test_rotation_varies_with_seed(self):
        # Different evidence (different seeds) must usually give different
        # plans; identical seeds always give identical plans. Variety lives
        # in the seed, not in mutable globals.
        seen = set()
        for day in range(7):
            plan = plan_day(state(), seed=1000 + day)
            seen.add(plan["meals"])
        self.assertGreater(len(seen), 1)

    def test_alert_suppresses_outdoor(self):
        plan = plan_day(state(alert=True), seed=7)
        self.assertTrue(plan["habits"])
        # alert-open plans may only use alert-compatible activities or rest.
        from app.habit_library import ACTIVITIES
        by_name = {a["name"]: a for a in ACTIVITIES}
        self.assertTrue(all(
            h == "Tanyakan bagaimana perasaan sebelum merencanakan aktivitas hari ini."
            or by_name.get(h, {}).get("alert_ok", False)
            for h in plan["habit_ids"] if h != "rest"
            for h in [next((a["name"] for a in ACTIVITIES if a["id"] == h), h)]))
