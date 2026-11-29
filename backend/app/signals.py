"""Canonical clinical signals derived from reviewed MCU rows and watch context.

Pure Python, no model dependencies: every function here is deterministic and
fast enough to run inside the request path and the evidence benchmark.

Design rule: every new signal may only narrow output toward safer, cited,
hedged guidance. Conflicting signals fall back to generic advice plus a
referral, never to a silent winner.
"""
from __future__ import annotations

import hashlib
import json
import re
from datetime import date
from typing import Any, Dict, List, Optional, Tuple

ANALYTES = (
    (r"glukosa puasa|gula darah puasa|fasting glucose", "glucose_fasting"),
    (r"glukosa sewaktu|gula darah sewaktu|random glucose", "glucose_random"),
    (r"glucose|glukosa|gula darah", "glucose"),
    (r"hemoglobin a1c|hba1c", "hba1c"),
    (r"hemoglobin|haemoglobin", "hemoglobin"),
    (r"leukosit|\bwbc\b", "wbc"),
    (r"trombosit|platelets?", "platelets"),
    (r"kolesterol total|total cholesterol", "total_cholesterol"),
    (r"kolesterol hdl|\bhdl\b", "hdl"),
    (r"kolesterol ldl|\bldl\b", "ldl"),
    (r"trigliserida|triglycerides?", "triglycerides"),
    (r"non[\s-]?hdl", "non_hdl"),
    (r"cholesterol/hdl|rasio.*kolesterol", "chol_hdl_ratio"),
    (r"kreatinin|creatinine", "creatinine"),
    (r"ureum|urea|\bbun\b", "bun"),
    (r"sgot|\bast\b", "ast"),
    (r"sgpt|\balt\b", "alt"),
    (r"sistol|systolic", "sbp"),
    (r"diastol|diastolic", "dbp"),
    (r"\bbmi\b|indeks massa", "bmi"),
    (r"berat|weight", "weight"),
    (r"tinggi|height", "height"),
    (r"parental.*diab|riwayat.*diab|family.*diab", "parental_diabetes"),
    (r"treatment.*b\.?p|terapi.*darah|pengobatan.*darah", "bp_treatment"),
    (r"fasting|puasa", "fasting"),
)

UNIT_FACTOR = {
    ("glucose", "glucose_fasting", "glucose_random"): {"mmol/l": 18.018},
    ("total_cholesterol", "hdl", "ldl", "triglycerides", "non_hdl"): {"mmol/l": 38.67},
    ("creatinine",): {"umol/l": 1 / 88.4},
}

FLAG_HIGH = {"h", "high", "tinggi", "t"}
FLAG_LOW = {"l", "low", "rendah", "r"}


def canonical_label(label: str) -> str:
    text = (label or "").strip().casefold()
    for pattern, analyte in ANALYTES:
        if re.search(pattern, text):
            return analyte
    return "other:" + (label or "").strip()[:60]


def parse_number(raw: str) -> Tuple[Optional[float], str]:
    text = (raw or "").strip().replace(",", ".")
    match = re.match(r"^\s*([<>≤≥]?)\s*(\d+(?:\.\d+)?)", text)
    if not match:
        return None, ""
    try:
        return float(match.group(2)), match.group(1)
    except ValueError:
        return None, ""


def to_mgdl(analyte: str, value: Optional[float], unit: str) -> Optional[float]:
    if value is None:
        return None
    key = (unit or "").strip().lower()
    if key in ("mg/dl", "mgdl", ""):
        return value
    for analytes, factors in UNIT_FACTOR.items():
        if analyte in analytes and key in factors:
            return value * factors[key]
    return None


def parse_range(raw: str) -> Tuple[Optional[float], Optional[float]]:
    text = (raw or "").replace(",", ".")
    m = re.search(r"(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)", text)
    if m:
        try:
            return float(m.group(1)), float(m.group(2))
        except ValueError:
            return None, None
    m = re.search(r"(?:[<>]\s*OR\s*=|[<>]=?|[≤≥])\s*(\d+(?:\.\d+)?)", text)
    if m:
        try:
            bound = float(m.group(1))
        except ValueError:
            return None, None
        sym = re.search(r"[<>≤≥]", text)
        if sym and sym.group() in ("<", "≤"):
            return None, bound
        return bound, None
    return None, None


def infer_flag(value: Optional[float], low: Optional[float],
               high: Optional[float], flag: str) -> str:
    t = (flag or "").strip().lower()
    if t in FLAG_HIGH:
        return "high"
    if t in FLAG_LOW:
        return "low"
    if value is None:
        return ""
    if high is not None and value > high:
        return "high"
    if low is not None and value < low:
        return "low"
    return ""


def severity_widths(value: Optional[float], low: Optional[float],
                    high: Optional[float]) -> float:
    if value is None or low is None or high is None or high <= low:
        return 0.0
    width = high - low
    if value > high:
        return (value - high) / width
    if value < low:
        return (low - value) / width
    return 0.0


def lab_age_days(lab_date: Optional[str], today: Optional[date] = None) -> Optional[int]:
    if not lab_date:
        return None
    try:
        y, m, d = (int(p) for p in str(lab_date).split("-"))
        return ((today or date.today()) - date(y, m, d)).days
    except (ValueError, TypeError):
        return None


def freshness(age_days: Optional[int]) -> str:
    if age_days is None or age_days < 0:
        return "missing"
    if age_days <= 90:
        return "fresh"
    if age_days <= 365:
        return "dated"
    return "old"


def normalize_rows(rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    out = []
    for row in rows or []:
        label = str(row.get("label", ""))
        value_raw = str(row.get("value", ""))
        unit_raw = str(row.get("unit", ""))
        range_raw = str(row.get("range", row.get("rentang", "")))
        analyte = canonical_label(label)
        value, comp = parse_number(value_raw)
        converted = to_mgdl(analyte, value, unit_raw)
        low, high = parse_range(range_raw)
        base = converted if converted is not None else value
        flag = infer_flag(base, low, high, str(row.get("flag", "")))
        out.append({
            "label": label, "analyte": analyte,
            "value_raw": value_raw, "value": value, "comparator": comp,
            "unit": unit_raw.strip(), "value_mgdl": converted,
            "range_raw": range_raw, "range_low": low, "range_high": high,
            "flag_raw": str(row.get("flag", "")), "flag": flag,
            "severity": severity_widths(base, low, high),
        })
    return out


def analyte_flag(normalized: List[Dict[str, Any]], *ids: str) -> str:
    for row in normalized:
        if row["analyte"] in ids and row["flag"] in ("high", "low"):
            return row["flag"]
    return ""


def evidence_key(state: Dict[str, Any], rows: List[Dict[str, Any]],
                 lab_date: Optional[str], readings: List[Any] | None = None,
                 watch_time: Optional[str] = None, simulated: bool = False,
                 stale: bool = False, window_id: Optional[str] = None) -> str:
    """Stable cache key for the daily brief.

    When ``window_id`` (``YYYY-MM-DD#slot`` Jakarta time) is given, live
    watch numbers are deliberately excluded: the same clinical evidence in
    the same scheduled window must hit the same key even though the watch
    ticks every second. Without ``window_id`` (older callers/tests) the
    legacy behaviour including readings is kept.
    """
    if window_id is not None:
        canonical = {
            "state": {k: state[k] for k in sorted(state)},
            "rows": sorted(
                (str(r.get("label", "")).strip().casefold(),
                 str(r.get("value", "")).strip(),
                 str(r.get("unit", "")).strip().casefold(),
                 str(r.get("flag", "")).strip().casefold())
                for r in (rows or [])),
            "lab_date": lab_date or "",
            "window": window_id,
        }
        raw = json.dumps(canonical, ensure_ascii=False, sort_keys=True)
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]
    canonical = {
        "state": {k: state[k] for k in sorted(state)},
        "rows": sorted(
            (str(r.get("label", "")).strip().casefold(),
             str(r.get("value", "")).strip(),
             str(r.get("unit", "")).strip().casefold(),
             str(r.get("flag", "")).strip().casefold())
            for r in (rows or [])),
        "lab_date": lab_date or "",
        "readings": [[t, v, u] for t, v, u in (readings or [])],
        "watch_time": watch_time or "",
        "simulated": bool(simulated),
        "stale": bool(stale),
    }
    raw = json.dumps(canonical, ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]
    canonical = {
        "state": {k: state[k] for k in sorted(state)},
        "rows": sorted(
            (str(r.get("label", "")).strip().casefold(),
             str(r.get("value", "")).strip(),
             str(r.get("unit", "")).strip().casefold(),
             str(r.get("flag", "")).strip().casefold())
            for r in (rows or [])),
        "lab_date": lab_date or "",
        "readings": [[t, v, u] for t, v, u in (readings or [])],
        "watch_time": watch_time or "",
        "simulated": bool(simulated),
        "stale": bool(stale),
    }
    raw = json.dumps(canonical, ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


def build_full_state(base_state: Dict[str, Any],
                     normalized: List[Dict[str, Any]],
                     lab_date: Optional[str],
                     today: Optional[date] = None) -> Dict[str, Any]:
    """Expands the 3-field LLM state into the full selector vector."""
    full = dict(base_state)
    full["glucose"] = analyte_flag(normalized, "glucose", "glucose_fasting", "glucose_random")
    full["hba1c"] = analyte_flag(normalized, "hba1c")
    full["lipids"] = analyte_flag(normalized, "ldl", "total_cholesterol", "triglycerides", "non_hdl")
    full["hdl_low"] = analyte_flag(normalized, "hdl") == "low"
    full["kidney"] = analyte_flag(normalized, "creatinine", "bun")
    full["anemia"] = analyte_flag(normalized, "hemoglobin", "wbc", "platelets")
    full["liver"] = analyte_flag(normalized, "ast", "alt")
    full["bp_high"] = analyte_flag(normalized, "sbp", "dbp") == "high"
    full["lab_age"] = freshness(lab_age_days(lab_date, today))
    flags = [r for r in normalized if r["flag"] in ("high", "low")]
    full["flag_count"] = len(flags)
    full["max_severity"] = round(max([r["severity"] for r in flags] + [0.0]), 2)
    return full

