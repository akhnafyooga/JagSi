"""Combine verified lab rows and device-scoped telemetry through the local LLM."""
import logging
import re
import subprocess
from .brief_worker import infer_pattern, lock
from datetime import datetime, timedelta, timezone

from .ai_summary import build_context, _parse
from .evidence_summary import daily_brief
from .local_brief import MODEL_ID
from .planner import plan_day
from .signals import build_full_state, evidence_key, normalize_rows


# Evidence-hash cache: identical evidence in, byte-identical brief out.
# Spam becomes free *and* identical; any evidence change misses honestly.
_BRIEF_CACHE: dict = {}
_BRIEF_CACHE_AT: dict = {}
_BRIEF_TTL_SECONDS = 60
_BRIEF_CACHE_SIZE = 256


def device_brief(store, device_id, wearer, rows, lab_date):
    rows = [{**r, "unit": r["unit"].strip() or "(satuan belum dikonfirmasi)"} for r in rows]
    ctx = build_context(store, device_id, wearer)
    latest = ctx["latest"] or {}
    when = _parse(latest.get("received_at"))
    stale = bool(latest and (not when or (datetime.now(timezone.utc) - when).total_seconds() >= 10))
    readings = [(title, latest[key], unit) for key, title, unit in (
        ("heart_rate", "detak jantung", "bpm"), ("spo2", "SpO2", "%"),
        ("body_temperature", "suhu", "°C")) if latest.get(key) is not None]
    alert = any(a["status"] != "acknowledged" for a in ctx["alerts_24h"])
    observations = dict(lab_date=lab_date, reviewed_rows=rows, readings=readings,
                        watch_time=latest.get("received_at") if when else None, simulated=bool(latest.get("simulated")),
                        stale=stale, active_alert=alert)
    watch = "kosong" if not readings or not when else "tertunda" if stale else "simulasi" if latest["simulated"] else "aktual"
    high = any(r["label"].strip().casefold() == "ldl cholesterol" and
               r["flag"].strip().lower() in ("h", "high", "tinggi") for r in rows)
    state = dict(watch=watch, alert=alert, ldl_high=high)
    normalized = normalize_rows(rows)
    full_state = build_full_state(state, normalized, lab_date)
    key = evidence_key(state, rows, lab_date, readings,
                       latest.get("received_at") if when else None,
                       bool(latest.get("simulated")), stale)
    now = datetime.now(timezone.utc).timestamp()
    cached = _BRIEF_CACHE.get(key)
    if cached is not None and now - _BRIEF_CACHE_AT.get(key, 0) < _BRIEF_TTL_SECONDS:
        return dict(cached)
    try:
        # Seed from the evidence hash, not the calendar date. Same inputs
        # always draw the same skeleton; new readings reseed honestly.
        variant = int(key, 16) % (2 ** 31)
        with lock:
            pattern = infer_pattern(**full_state, variant=variant)
        plan = plan_day(full_state, variant)
        sections = daily_brief(wearer=wearer, structured=True, plan=plan, **observations)
        slots = {"NAME": wearer, "FACTS": next(iter(sections.values())),
                 "HABITS": sections.get("Kebiasaan hari ini", ""),
                 "MEALS": sections.get("Pilihan makan", ""),
                 "ACTION": sections.get("Langkah sekarang", "")}
        text = re.sub(r"\b(?:NAME|FACTS|HABITS|MEALS|ACTION)\b", lambda match: slots[match[0]], pattern)
        result = {"text": text, "model": MODEL_ID, "source": "local_llm"}
        if len(_BRIEF_CACHE) >= _BRIEF_CACHE_SIZE:
            oldest = min(_BRIEF_CACHE_AT, key=_BRIEF_CACHE_AT.get)
            del _BRIEF_CACHE[oldest]
            del _BRIEF_CACHE_AT[oldest]
        _BRIEF_CACHE[key] = dict(result)
        _BRIEF_CACHE_AT[key] = now
        return result
    except (OSError, subprocess.SubprocessError, KeyError, ValueError) as exc:
        logging.getLogger("jagsi.ai").warning("Daily brief used local rules (%s)", type(exc).__name__)
        fallback = {"text": daily_brief(wearer=wearer, **observations), "model": "JagSi rules", "source": "rules"}
        _BRIEF_CACHE[key] = dict(fallback)
        _BRIEF_CACHE_AT[key] = now
        return fallback