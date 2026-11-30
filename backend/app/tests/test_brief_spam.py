"""Spam-proof determinism: identical evidence in, byte-identical brief out.

Same readings + same reviewed rows + same lab_date, under rapid refresh,
cache eviction and a worker restart equivalent, must return identical text,
source and sections. Phrasing must not reshuffle at the Jakarta midnight
boundary either: the sampling seed is derived from the evidence, not the
calendar date.
"""
import json
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import Mock, patch

from app.brief_worker import infer_pattern
from app.device_brief import device_brief
from app.local_brief import MODEL_ID, inference_plans
from app.store import Store

ROWS = [
    {"label": "Glucose", "value": "115", "unit": "mg/dL", "flag": "H"},
    {"label": "Hemoglobin A1c", "value": "6.1", "unit": "%", "flag": "H"},
    {"label": "Total cholesterol", "value": "164", "unit": "mg/dL", "flag": ""},
    {"label": "HDL cholesterol", "value": "81", "unit": "mg/dL", "flag": ""},
    {"label": "Triglycerides", "value": "45", "unit": "mg/dL", "flag": ""},
    {"label": "LDL cholesterol", "value": "74", "unit": "mg/dL", "flag": ""},
]
LAB_DATE = "2014-04-28"


def clock_at(year, month, day, hour, minute):
    class Clock(datetime):
        @classmethod
        def now(cls, tz=None):
            return cls(year, month, day, hour, minute, tzinfo=timezone.utc)
    return Clock


def fake_run_factory():
    """Simulates the real sampler: same variant in, same pattern out;
    different variant in, different phrasing out. Valid patterns only."""

    def fake_run(*args, **kwargs):
        request = json.loads(kwargs["input"])
        variant = request.get("variant")
        state = {k: request[k] for k in ("watch", "alert", "ldl_high")}
        options = inference_plans(state)
        index = (variant or 0) % len(options)
        return Mock(stdout=json.dumps({"model": MODEL_ID, "pattern": options[index]}))

    return fake_run


class SpamDeterminismTest(TestCase):
    def setUp(self):
        self.folder = TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.store = Store(Path(self.folder.name) / "spam.db")
        self.store.insert_telemetry(dict(
            device_id="spam-watch", sim=False, heart_rate=74, spo2=97.92,
            body_temperature=36.6, uptime_ms=1000))
        self.store.upsert_device({"device_id": "spam-watch", "state": "online"})
        infer_pattern.cache_clear()
        self.addCleanup(infer_pattern.cache_clear)

    def brief(self, **over):
        rows = [dict(r) for r in ROWS]
        return device_brief(self.store, "spam-watch", "Pasien Uji",
                            over.get("rows", rows), over.get("lab_date", LAB_DATE))

    @patch("app.brief_worker.subprocess.run")
    def test_rapid_refresh_is_identical(self, run):
        run.side_effect = fake_run_factory()
        with patch("app.device_brief.datetime", clock_at(2026, 11, 29, 3, 21)):
            first = self.brief()
            for _ in range(20):
                repeat = self.brief()
                self.assertEqual(repeat, first)

    @patch("app.brief_worker.subprocess.run")
    def test_cache_eviction_and_restart_keep_output(self, run):
        run.side_effect = fake_run_factory()
        with patch("app.device_brief.datetime", clock_at(2026, 11, 29, 3, 21)):
            first = self.brief()
            for i in range(70):
                state_rows = [dict(label="LDL cholesterol", value=str(100 + i),
                                    unit="mg/dL", flag="H" if i % 2 else "")]
                device_brief(self.store, f"other-{i}", "Lain",
                             state_rows, LAB_DATE)
            infer_pattern.cache_clear()  # worker restart equivalent
            for _ in range(20):
                self.assertEqual(self.brief(), first)

    @patch("app.brief_worker.subprocess.run")
    def test_midnight_boundary_does_not_reshuffle(self, run):
        run.side_effect = fake_run_factory()
        with patch("app.device_brief.datetime", clock_at(2026, 11, 29, 16, 59)):
            before = self.brief()  # 23:59 Jakarta
        infer_pattern.cache_clear()
        with patch("app.device_brief.datetime", clock_at(2026, 11, 29, 17, 1)):
            after = self.brief()  # 00:01 Jakarta, next day
        self.assertEqual(after, before)

    @patch("app.brief_worker.subprocess.run")
    def test_changed_evidence_changes_output(self, run):
        run.side_effect = fake_run_factory()
        with patch("app.device_brief.datetime", clock_at(2026, 11, 29, 3, 21)):
            base = self.brief()
            rows = [dict(r) for r in ROWS]
            rows[0] = dict(rows[0], value="200")
            changed = self.brief(rows=rows)
        self.assertNotEqual(changed["text"], base["text"])
        self.assertIn("200", changed["text"])
