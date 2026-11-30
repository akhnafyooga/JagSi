"""Regression checks for the offline daily brief path."""
from unittest import TestCase
from unittest.mock import Mock, patch
import json

from app.brief_worker import infer_pattern
from app.device_brief import _BRIEF_CACHE, _BRIEF_CACHE_AT, device_brief
from app.local_brief import MODEL_ID, inference_plans


class DeviceBriefTest(TestCase):
    def setUp(self):
        self.ctx = dict(latest=None, alerts_24h=[])
        self.row = dict(label="LDL cholesterol", value="<142", unit="mg/dL", flag="H")
        infer_pattern.cache_clear()
        _BRIEF_CACHE.clear()
        _BRIEF_CACHE_AT.clear()
        self.addCleanup(infer_pattern.cache_clear)
        self.addCleanup(_BRIEF_CACHE.clear)
        self.addCleanup(_BRIEF_CACHE_AT.clear)

    @patch("app.brief_worker.subprocess.run")
    @patch("app.device_brief.build_context")
    @patch("app.device_brief.day_window", return_value=("2026-05-02#0", 0))
    def test_served_pattern_preserves_evidence(self, window, context, run):
        context.return_value = self.ctx
        state = dict(watch="kosong", alert=False, ldl_high=True)
        run.return_value = Mock(stdout=json.dumps({"model": MODEL_ID, "pattern": inference_plans(state)[0]}))
        result = device_brief(None, "test-watch", "Bu Sari", [self.row], "2026-05-02")
        self.assertEqual(result["source"], "local_llm")
        self.assertIn("LDL cholesterol <142 mg/dL", result["text"])
        self.assertIn("2026-05-02", result["text"])
        request = json.loads(run.call_args.kwargs["input"])
        self.assertIsInstance(request.pop("variant"), int)
        # The worker now receives the expanded selector vector: the 3-field
        # triage plus glucose/hba1c/lipid/kidney/anemia/liver/bp/lab-age flags.
        self.assertEqual(request["watch"], "kosong")
        self.assertEqual(request["alert"], False)
        self.assertEqual(request["ldl_high"], True)
        self.assertEqual(request["lipids"], "high")
        self.assertEqual(request["lab_age"], "dated")
        self.assertEqual(request["flag_count"], 1)
        self.assertIn("Sarapan:", result["text"])
        # watch is kosong in the mocked context, so only indoor-safe habits
        # are allowed; the exact pick rotates with the window seed.
        self.assertIn("Kebiasaan hari ini", result["text"])
        self.assertNotIn("Jalan santai di permukaan rata", result["text"])
        device_brief(None, "another-watch", "Another wearer", [self.row], None)
        # Different lab_date ("2026-05-02" vs None) is different evidence, so
        # the worker runs again; the evidence cache holds one entry per key.
        self.assertEqual(run.call_count, 2)
        self.assertEqual(len(_BRIEF_CACHE), 2)

    @patch("app.brief_worker.subprocess.run")
    @patch("app.device_brief.build_context")
    def test_unavailable_or_invalid_model_stays_local(self, context, run):
        context.return_value = {**self.ctx, "alerts_24h": [{"status": "open"}]}
        for response in (OSError(), Mock(stdout='{"pattern":"unverified"}')):
            run.side_effect = [response]
            result = device_brief(None, "test", "Bu Sari", [], None)
            self.assertEqual(result["source"], "rules")
            self.assertIn("Langkah sekarang", result["text"])
            self.assertNotIn("Pilihan makan", result["text"])

    @patch("app.brief_worker.subprocess.run", side_effect=OSError())
    @patch("app.device_brief.build_context")
    def test_cache_is_per_wearer_name(self, context, run):
        context.return_value = self.ctx
        first = device_brief(None, "watch", "Ibu Sari", [], None)
        second = device_brief(None, "watch", "John Doe", [], None)
        self.assertIn("Ibu Sari", first["text"])
        self.assertIn("John Doe", second["text"])
        self.assertNotIn("Ibu Sari", second["text"])
