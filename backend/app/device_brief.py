"""Combine verified lab rows and device-scoped telemetry through the local LLM."""
import logging
import re
import subprocess
from .brief_worker import infer_pattern, lock
from datetime import datetime, timedelta, timezone

from .ai_summary import build_context, _parse
from .evidence_summary import daily_brief
from .local_brief import MODEL_ID
from .planner import day_window, plan_day
from .signals import build_full_state, evidence_key, normalize_rows


# Evidence-hash cache: identical evidence in the same window, byte-identical
# brief out. Spam becomes free *and* identical; any evidence change misses
# honestly. TTL covers the longest gap between windows (15.00 -> 00.00).
_BRIEF_CACHE: dict = {}
_BRIEF_CACHE_AT: dict = {}
_BRIEF_CACHE_TTL_SECONDS = 9 * 3600 + 300
_BRIEF_CACHE_SIZE = 256


def device_brief(store, device_id, wearer, rows, lab_date):
    # Unitless rows (YES/NO answers, history flags) never had a unit; only
    # strip whitespace and leave them empty. The summary formats them without
    # a trailing placeholder so Height/Weight keep their real units (ft/in,
    # lbs/kg) and history rows render as bare values.
    rows = [{**r, "unit": (r.get("unit") or "").strip()} for r in rows]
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
    # Scheduled windows (WIB): 00.00, 09.00, 15.00, 19.00, looping daily.
    # Same clinical evidence in the same window -> identical brief, even
    # though the live watch ticks every second. New window -> fresh habits
    # timing; new calendar day -> fresh menu (meals stay pinned all day).
    window_id, slot = day_window()
    day_id = window_id.split("#")[0]
    meal_key = evidence_key(state, rows, lab_date, window_id=day_id)
    key = evidence_key(state, rows, lab_date, window_id=window_id)
    # The brief names the wearer, so two profiles with the same evidence
    # must not share a cached brief.
    cache_key = (wearer, key)
    now = datetime.now(timezone.utc).timestamp()
    cached = _BRIEF_CACHE.get(cache_key)
    if cached is not None and now - _BRIEF_CACHE_AT.get(cache_key, 0) < _BRIEF_CACHE_TTL_SECONDS:
        return dict(cached)
    try:
        # Meal seed is day-pinned (menu fixed all day); variant is
        # window-pinned (habits timing + skeleton rotate at 00/09/15/19).
        meal_seed = int(meal_key, 16) % (2 ** 31)
        variant = int(key, 16) % (2 ** 31)
        with lock:
            pattern = infer_pattern(**full_state, variant=variant)
        plan = plan_day(full_state, meal_seed, slot=slot, habit_seed=variant)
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
        _BRIEF_CACHE[cache_key] = dict(result)
        _BRIEF_CACHE_AT[cache_key] = now
        return result
    except (OSError, subprocess.SubprocessError, KeyError, ValueError) as exc:
        logging.getLogger("jagsi.ai").warning("Daily brief used local rules (%s)", type(exc).__name__)
        fallback = {"text": daily_brief(wearer=wearer, **observations), "model": "JagSi rules", "source": "rules"}
        _BRIEF_CACHE[cache_key] = dict(fallback)
        _BRIEF_CACHE_AT[cache_key] = now
        return fallback