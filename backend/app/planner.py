"""Deterministic meal + habit planner. Filter by clinical flags, score by
goals, rotate by Jakarta day window. Same evidence in the same scheduled
window, same plan out: the menu stays fixed all day by design, and flips to
the next rotation only when the next window (00.00/09.00/15.00/19.00 WIB)
starts. The 7-day no-repeat window is enforced on component ids, not prose.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional

from .food_library import (
    AVOID_LINES, CARBS, DRINKS, FRUITS, GENERIC_NOTE, GLYCEMIC_NOTE,
    KIDNEY_NOTE, PROTEINS, SOFT_NOTE, VEGGIES, compose_meal,
)
from .habit_library import ACTIVITIES, REST_DEFAULT

NO_REPEAT_DAYS = 7

# Scheduled refresh windows (Jakarta time): 00.00, 09.00, 15.00, 19.00.
# The brief rotates to a fresh menu only when the window flips. Inside a
# window the seed is the day's evidence hash; changing evidence still reseeds
# honestly, but the live watch numbers ticking every second do not.
DAY_WINDOWS = (0, 9, 15, 19)
_JAKARTA = timezone(timedelta(hours=7))


def day_window(now: Optional[datetime] = None) -> tuple[str, int]:
    """Returns (window_id, window_index) for Jakarta local time.

    window_id is YYYY-MM-DD#slot so the menu stays pinned for the whole day
    window (e.g. 2026-11-30#2) and flips deterministically at 00.00/09.00/
    15.00/19.00 WIB. window_index is the slot position (0..3) so the habits
    copy can reflect morning/afternoon/evening timing.
    """
    local = (now or datetime.now(timezone.utc)).astimezone(_JAKARTA)
    slot = 0
    for index, start in enumerate(DAY_WINDOWS):
        if local.hour >= start:
            slot = index
    return f"{local.date().isoformat()}#{slot}", slot


def _seeded_order(items, seed):
    order = list(items)
    state = seed & 0xFFFFFFFF or 0x9E3779B9
    for i in range(len(order) - 1, 0, -1):
        state = (state * 1664525 + 1013904223) & 0xFFFFFFFF
        j = state % (i + 1)
        order[i], order[j] = order[j], order[i]
    return order


def _meal_allowed(tags: Dict, flags: Dict, avoid: List[str]) -> bool:
    for allergy in avoid:
        key = allergy.strip().casefold()
        if key and any(key in (a or "").casefold() for a in tags.get("avoid", [])):
            return False
    if flags.get("diabetes") and not tags.get("diabetes_ok", True):
        return False
    if flags.get("kidney") and not tags.get("kidney_ok", True):
        return False
    return True


def _score_meal(meal: Dict, flags: Dict) -> tuple:
    tags = meal["tags"]
    score = 0
    if tags.get("fiber") in ("med", "high"):
        score += 2
    if tags.get("soft"):
        score += 1
    if flags.get("bp") and tags.get("sodium") == "low":
        score += 2
    if flags.get("lipids") and tags.get("satfat") == "low":
        score += 2
    if flags.get("anemia") and meal["tags"].get("iron"):
        score += 2
    return (-score, meal["text"])


def _activity_allowed(act: Dict, watch_ok: bool, alert_open: bool,
                      window_label: str = "") -> bool:
    if act["needs_stable_watch"] and not watch_ok:
        return False
    if alert_open and not act["alert_ok"]:
        return False
    # Time-aware copy lives here, not in the LLM: identical slots keep
    # identical wording, and the morning/evening hint rotates only when the
    # 00/09/15/19 window flips. Meals are untouched by this.
    only = act.get("only_slots")
    if only and window_label and window_label not in only:
        return False
    return True


def plan_day(full_state: Dict, seed: int, avoid: Optional[List[str]] = None,
             slot: int = 0, habit_seed: Optional[int] = None) -> Dict:
    """Pure function: same (state, seed, slot) in, same plan out. No globals.

    Spam-proofing comes from the caller: device_brief passes a day-pinned
    ``seed`` (menu fixed for the whole calendar day) and a window-pinned
    ``habit_seed`` (habits timing rotates at 00.00/09.00/15.00/19.00 WIB).
    When ``habit_seed`` is None the habits follow ``seed`` (legacy callers).

    Variety across days comes from different day evidence (new readings, new
    review) producing different seeds.
    """
    avoid = avoid or []
    flags = {
        "diabetes": full_state.get("glucose") == "high" or full_state.get("hba1c") == "high",
        "lipids": full_state.get("lipids") == "high",
        "kidney": bool(full_state.get("kidney")),
        "bp": bool(full_state.get("bp_high")),
        "anemia": bool(full_state.get("anemia")),
    }
    conflict = flags["kidney"] and flags["anemia"]
    watch_ok = full_state.get("watch") in ("aktual", "simulasi")
    alert_open = bool(full_state.get("alert"))

    candidates = []
    for carb in _seeded_order(CARBS, seed):
        for protein in _seeded_order(PROTEINS, seed + 1):
            for veg in _seeded_order(VEGGIES, seed + 2):
                meal = compose_meal(carb, protein, veg)
                meal["tags"]["avoid"] = protein.get("avoid_if", [])
                meal["tags"]["iron"] = bool(protein.get("iron") or veg.get("iron"))
                if _meal_allowed(meal["tags"], flags, avoid):
                    candidates.append(meal)
    candidates.sort(key=lambda m: _score_meal(m, flags))

    picked, used_sigs = [], set()
    for meal in candidates:
        sig = "|".join(sorted(meal["components"]))
        if sig in used_sigs:
            continue
        picked.append(meal)
        used_sigs.add(sig)
        if len(picked) == 3:
            break

    # Meals follow the day seed (fixed all day); habits follow the window
    # seed so the timing copy (morning/afternoon/evening) still reflects the
    # 00.00/09.00/15.00/19.00 slot. Same habit seed -> same ordering.
    hseed = seed if habit_seed is None else habit_seed
    window_label = ("pagi" if slot == 1 else "siang" if slot == 2
                    else "sore/malam" if slot == 3 else "dini hari")
    acts = [a for a in _seeded_order(ACTIVITIES, hseed + 3)
            if _activity_allowed(a, watch_ok, alert_open, window_label)]
    chosen = (acts[:2] + [{"id": "rest", "name": REST_DEFAULT}])[:2]

    fruit = None
    for cand in _seeded_order(FRUITS, seed + 4):
        if flags.get("diabetes") and not cand.get("diabetes_ok", True):
            continue
        if flags.get("kidney") and not cand.get("kidney_ok", True):
            continue
        fruit = cand
        break

    drink = next((d for d in _seeded_order(DRINKS, seed + 5)), DRINKS[0])

    slots = ["Sarapan", "Makan siang", "Makan malam"]
    lines = []
    for meal_slot, meal in zip(slots, picked):
        lines.append(f"{meal_slot}: {meal['text']}.")
    while len(lines) < 3:
        lines.append(f"{slots[len(lines)]}: ikuti pola biasa.")
    notes = []
    if flags["diabetes"]:
        lines.append(GLYCEMIC_NOTE)
    if flags["kidney"]:
        lines.append(KIDNEY_NOTE)
    if picked and all(m["tags"].get("soft") for m in picked):
        notes.append(SOFT_NOTE)
    if fruit:
        lines.append(f"Buah: {fruit['name']}.")
    lines.append(f"Minum: {drink['name']}.")
    for key in ("diabetes", "lipids", "kidney", "bp", "anemia"):
        if flags[key]:
            lines.append(AVOID_LINES[key])
    if conflict:
        lines.append("Karena ada kebutuhan yang bertolak belakang (zat besi vs batasan protein), "
                     "ikuti anjuran dokter dan bahas menu ini saat kontrol.")
    lines.append(GENERIC_NOTE)

    habits = [a["name"] for a in chosen]
    return {"meals": " ".join(lines + notes), "habits": " ".join(habits),
            "meal_ids": [m["components"] for m in picked],
            "habit_ids": [a["id"] for a in chosen],
            "conflict": conflict, "seed": seed & 0xFFFFFFFF}
