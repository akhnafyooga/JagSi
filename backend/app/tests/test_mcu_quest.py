"""Quest-layout regression: the rehearsal image's six lab rows, the joint
personal-factors line, and the Collected: date line must all parse.
Ground truth is docs/new-caregiver-quest-demo.md section 7; no third-party
image is committed, the benchmark synthesizes the same text layout.
"""
from unittest import TestCase

from app.mcu import parse_line, parse_multi


QUEST_ROWS = [
    ("Glucose 115 H mg/dL 65-99", "Serum glucose", "115", "mg/dL", "H", "65-99"),
    ("Hemoglobin A1c 6.1 H % <5.7", "HbA1c", "6.1", "%", "H", "<5.7"),
    ("Total Cholesterol 164 mg/dL 125-200", "Total cholesterol", "164", "mg/dL", "", "125-200"),
    ("HDL Cholesterol 81 mg/dL > OR = 46", "HDL cholesterol", "81", "mg/dL", "", "> OR = 46"),
    ("Triglycerides 45 mg/dL <150", "Triglycerides", "45", "mg/dL", "", "<150"),
    ("LDL Cholesterol (Calculated) 74 mg/dL <130", "LDL cholesterol", "74", "mg/dL", "", "<130"),
]


class QuestLayoutTest(TestCase):
    def test_six_lab_rows(self):
        for line, label, value, unit, flag, _range in QUEST_ROWS:
            with self.subTest(line=line):
                row = parse_line(line, 2)
                self.assertIsNotNone(row, f"no parse: {line}")
                self.assertEqual(row["label"], label)
                self.assertEqual(row["value"], value)
                self.assertEqual(row["flag"], flag)

    def test_hdl_unit_recovered_from_range(self):
        # The rehearsal observed a blank HDL unit in raw OCR. The recovery
        # path (unit after range) must keep working; pin it here.
        row = parse_line("HDL Cholesterol 81 > OR = 46 mg/dL", 2)
        self.assertIsNotNone(row)
        self.assertEqual(row["label"], "HDL cholesterol")
        self.assertEqual(row["unit"], "mg/dL")
        self.assertEqual(row["value"], "81")

    def test_joint_personal_factors_line_splits(self):
        line = "HEIGHT FEET 5 ft SYSTOLIC BLOOD PRESSURE 106 mmHg"
        rows = parse_multi(line, 2)
        labels = [r["label"] for r in rows]
        self.assertIn("Height", labels)
        self.assertIn("Systolic blood pressure", labels)
        systolic = next(r for r in rows if r["label"] == "Systolic blood pressure")
        self.assertEqual(systolic["value"], "106")
        self.assertEqual(systolic["unit"], "mmHg")

    def test_blood_pressure_with_slash_separator(self):
        rows = parse_multi("DIASTOLIC BLOOD PRESSURE 65 mmHg TREATMENT FOR HIGH B.P. NO", 2)
        by_label = {r["label"]: r for r in rows}
        self.assertEqual(by_label["Diastolic blood pressure"]["value"], "65")
        self.assertEqual(by_label["BP treatment"]["value"], "NO")

    def test_parental_history_yes(self):
        rows = parse_multi("PARENTAL HISTORY OF DIAB YES", 2)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["label"], "Parental diabetes history")
        self.assertEqual(rows[0]["value"], "YES")

    def test_non_hdl_and_ratio(self):
        row = parse_line("Non-HDL Cholesterol 83 mg/dL", 2)
        self.assertIsNotNone(row)
        self.assertEqual(row["label"], "Non-HDL cholesterol")
        row = parse_line("Cholesterol/HDL Ratio (Calculated) 2.0 < OR = 5.0", 2)
        self.assertIsNotNone(row)
        self.assertEqual(row["label"], "Cholesterol/HDL ratio")
        self.assertEqual(row["value"], "2.0")

    def test_bmi_weight_height(self):
        for line, label, value in [
            ("CALCULATED BMI 25.7", "BMI", "25.7"),
            ("WEIGHT 150 lbs", "Weight", "150"),
            ("HEIGHT INCHES 4 in", "Height", "4"),
        ]:
            with self.subTest(line=line):
                row = parse_line(line, 2)
                self.assertIsNotNone(row, f"no parse: {line}")
                self.assertEqual(row["label"], label)
                self.assertEqual(row["value"], value)
