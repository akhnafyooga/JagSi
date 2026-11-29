"""Compositional Indonesian menu library for the daily brief.

Hundreds of combinations from tagged components, not hand-written menus.
Every component carries safety tags; dishes inherit the strictest tag, so a
new clinical flag can only narrow toward safer dishes, never invent one.

Tags: sugar/sodium/satfat/fiber in low|med|high; soft bool (easy chewing);
diabetes_ok/kidney_ok bool; iron bool (iron-rich protein); avoid_if allergies.
"""
from __future__ import annotations

from typing import Dict, List

CARBS = [
    {"id": "nasi-merah", "name": "nasi merah porsi terukur", "sugar": "med", "sodium": "low", "satfat": "low", "fiber": "high", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "oatmeal", "name": "oatmeal tanpa gula", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "high", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "ubi", "name": "ubi kukus porsi terukur", "sugar": "med", "sodium": "low", "satfat": "low", "fiber": "med", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "jagung", "name": "jagung rebus", "sugar": "med", "sodium": "low", "satfat": "low", "fiber": "med", "soft": False, "diabetes_ok": True, "kidney_ok": True},
    {"id": "kentang", "name": "kentang kukus porsi terukur", "sugar": "med", "sodium": "low", "satfat": "low", "fiber": "med", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "roti-gandum", "name": "roti gandum 1 lembar", "sugar": "med", "sodium": "med", "satfat": "low", "fiber": "med", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "bihun", "name": "bihun kuah bening porsi terukur", "sugar": "med", "sodium": "med", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "soun", "name": "soun kuah bening", "sugar": "low", "sodium": "med", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "singkong", "name": "singkong kukus porsi kecil", "sugar": "med", "sodium": "low", "satfat": "low", "fiber": "med", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "bubur-merah", "name": "bubur merah encer porsi kecil", "sugar": "high", "sodium": "low", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": False, "kidney_ok": True},
]

PROTEINS = [
    {"id": "pepes-ikan", "name": "pepes ikan", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True, "iron": False, "avoid_if": ["fish-allergy"]},
    {"id": "tahu-kukus", "name": "tahu kukus", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True, "iron": False, "avoid_if": ["soy-allergy"]},
    {"id": "tempe-kukus", "name": "tempe kukus", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "high", "soft": False, "diabetes_ok": True, "kidney_ok": True, "iron": True, "avoid_if": ["soy-allergy"]},
    {"id": "telur-rebus", "name": "telur rebus", "sugar": "low", "sodium": "low", "satfat": "med", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True, "iron": True, "avoid_if": ["egg-allergy"]},
    {"id": "ayam-kukus", "name": "ayam kukus tanpa kulit", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True, "iron": False, "avoid_if": []},
    {"id": "ikan-bakar", "name": "ikan bakar tanpa arang berlebih", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True, "iron": False, "avoid_if": ["fish-allergy"]},
    {"id": "udang-kukus", "name": "udang kukus", "sugar": "low", "sodium": "med", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True, "iron": False, "avoid_if": ["shellfish-allergy"]},
    {"id": "hati-ayam", "name": "hati ayam porsi kecil", "sugar": "low", "sodium": "low", "satfat": "med", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": False, "iron": True, "avoid_if": []},
    {"id": "daging-tanpa-lemak", "name": "daging sapi tanpa lemak porsi kecil", "sugar": "low", "sodium": "low", "satfat": "med", "fiber": "low", "soft": False, "diabetes_ok": True, "kidney_ok": False, "iron": True, "avoid_if": []},
    {"id": "kacang-merah", "name": "kacang merah rebus", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "high", "soft": True, "diabetes_ok": True, "kidney_ok": False, "iron": True, "avoid_if": []},
]

VEGGIES = [
    {"id": "sayur-bening", "name": "sayur bening", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "med", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "sup-sayur", "name": "sup sayur", "sugar": "low", "sodium": "med", "satfat": "low", "fiber": "med", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "tumis-bayam", "name": "tumis bayam ringan", "sugar": "low", "sodium": "med", "satfat": "low", "fiber": "high", "soft": True, "diabetes_ok": True, "kidney_ok": True, "iron": True},
    {"id": "kangkung", "name": "kangkung rebus", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "high", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "wortel-kukus", "name": "wortel kukus", "sugar": "med", "sodium": "low", "satfat": "low", "fiber": "med", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "labu-siam", "name": "labu siam kukus", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "med", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "buncis", "name": "buncis rebus", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "med", "soft": False, "diabetes_ok": True, "kidney_ok": True},
    {"id": "tomat", "name": "tomat segar", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "daun-kelor", "name": "sayur daun kelor", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "high", "soft": True, "diabetes_ok": True, "kidney_ok": True, "iron": True},
    {"id": "capcay", "name": "capcay kuah tanpa santan", "sugar": "low", "sodium": "med", "satfat": "low", "fiber": "med", "soft": True, "diabetes_ok": True, "kidney_ok": True},
]

FRUITS = [
    {"id": "pepaya", "name": "pepaya potong", "sugar": "med", "sodium": "low", "satfat": "low", "fiber": "high", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "pisang-kecil", "name": "pisang ukuran kecil", "sugar": "high", "sodium": "low", "satfat": "low", "fiber": "med", "soft": True, "diabetes_ok": True, "kidney_ok": False},
    {"id": "apel", "name": "apel potong", "sugar": "med", "sodium": "low", "satfat": "low", "fiber": "high", "soft": False, "diabetes_ok": True, "kidney_ok": True},
    {"id": "jeruk", "name": "jeruk manis", "sugar": "med", "sodium": "low", "satfat": "low", "fiber": "med", "soft": True, "diabetes_ok": True, "kidney_ok": False},
    {"id": "semangka", "name": "semangka potong kecil", "sugar": "high", "sodium": "low", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": False, "kidney_ok": True},
    {"id": "melon", "name": "melon potong", "sugar": "med", "sodium": "low", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "alpukat-kecil", "name": "alpukat porsi kecil", "sugar": "low", "sodium": "low", "satfat": "med", "fiber": "high", "soft": True, "diabetes_ok": True, "kidney_ok": False},
    {"id": "pir", "name": "pir potong", "sugar": "med", "sodium": "low", "satfat": "low", "fiber": "high", "soft": False, "diabetes_ok": True, "kidney_ok": True},
]

DRINKS = [
    {"id": "air-putih", "name": "air putih", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "teh-tawar", "name": "teh tawar hangat", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "infused", "name": "air infused buah tanpa gula", "sugar": "low", "sodium": "low", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "susu-rendah", "name": "susu rendah lemak 1 gelas kecil", "sugar": "med", "sodium": "med", "satfat": "med", "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True},
    {"id": "jus-tanpa-gula", "name": "jus buah tanpa gula tambahan porsi kecil", "sugar": "med", "sodium": "low", "satfat": "low", "fiber": "low", "soft": True, "diabetes_ok": False, "kidney_ok": True},
]

AVOID_LINES = {
    "diabetes": "Batasi minuman manis dan makanan tinggi gula.",
    "lipids": "Batasi gorengan, santan kental, dan daging berlemak.",
    "kidney": "Hindari makanan tinggi garam dan batasi asupan protein hewani berlebih; bahas porsi protein saat kontrol.",
    "bp": "Batasi makanan tinggi garam seperti mi instan dan makanan awetan.",
    "anemia": "Pilih lauk sumber zat besi bila sesuai anjuran; bahas suplemen hanya dengan tenaga kesehatan.",
}

GLYCEMIC_NOTE = "Pilih karbohidrat porsi terukur dan utamakan lauk kukus/pepes serta sayur."
KIDNEY_NOTE = "Sesuaikan porsi protein dengan anjuran dokter; data ini bukan takaran medis."
SOFT_NOTE = "Tekstur lunak dipilih agar mudah dikunyah."
GENERIC_NOTE = "Sesuaikan dengan alergi dan aturan makan yang sudah diberikan."


def _strictest(items):
    order = {"low": 0, "med": 1, "high": 2}
    out = {"sugar": "low", "sodium": "low", "satfat": "low",
           "fiber": "low", "soft": True, "diabetes_ok": True, "kidney_ok": True}
    for key in ("sugar", "sodium", "satfat"):
        out[key] = max((i[key] for i in items), key=lambda v: order[v])
    for key in ("fiber",):
        out[key] = max((i[key] for i in items), key=lambda v: order[v])
    out["soft"] = all(i.get("soft", True) for i in items)
    out["diabetes_ok"] = all(i.get("diabetes_ok", True) for i in items)
    out["kidney_ok"] = all(i.get("kidney_ok", True) for i in items)
    return out


def compose_meal(carb, protein, veg, fruit=None):
    parts = [carb, protein, veg] + ([fruit] if fruit else [])
    tags = _strictest(parts)
    names = f"{carb['name']}, {protein['name']}, dan {veg['name']}"
    if fruit:
        names += f", pencuci mulut {fruit['name']}"
    return {"text": names, "tags": tags,
            "components": [c["id"] for c in parts]}
