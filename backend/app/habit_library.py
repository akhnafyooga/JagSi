"""Low-impact activity library for the daily brief. Tagged like food: every entry
declares intensity, setting, watch requirements and alert compatibility, so
new clinical signals can only narrow toward gentler options, never invent one.
"""
from __future__ import annotations

ACTIVITIES = [
    {"id": "tanya-kabar", "name": "Awali hari dengan menanyakan kabar dan keluhan; sesuaikan rencana dengan kondisi hari ini.", "intensity": "rest", "setting": "indoor", "needs_stable_watch": False, "alert_ok": False},
    {"id": "catat-kegiatan", "name": "Catat kegiatan saat jam mengambil bacaan agar hasilnya lebih mudah dibandingkan.", "intensity": "rest", "setting": "indoor", "needs_stable_watch": True, "alert_ok": True},
    {"id": "jalan-santai", "name": "Jalan santai di permukaan rata 10-15 menit bila merasa sehat.", "intensity": "light", "setting": "outdoor", "needs_stable_watch": True, "alert_ok": False},
    {"id": "gerak-duduk", "name": "Gerakan ringan sambil duduk: angkat kaki bergantian dan putar bahu perlahan.", "intensity": "light", "setting": "indoor", "needs_stable_watch": False, "alert_ok": False},
    {"id": "peregangan", "name": "Peregangan ringan leher, bahu, dan pergelangan kaki masing-masing 30 detik.", "intensity": "light", "setting": "indoor", "needs_stable_watch": False, "alert_ok": False},
    {"id": "jalan-pagi", "name": "Jalan pagi sebelum pukul 09.00, bawa air minum, hindari terik.", "intensity": "light", "setting": "outdoor", "needs_stable_watch": True, "alert_ok": False},
    {"id": "berdiri-duduk", "name": "Latihan berdiri-duduk dari kursi yang kokoh 5-8 kali dengan pendamping.", "intensity": "moderate", "setting": "indoor", "needs_stable_watch": True, "alert_ok": False},
    {"id": "keseimbangan", "name": "Latihan keseimbangan ringan berpegangan: berdiri satu kaki 10 detik bergantian.", "intensity": "moderate", "setting": "indoor", "needs_stable_watch": True, "alert_ok": False},
    {"id": "taman", "name": "Duduk santai di taman teduh sambil melatih pernapasan dalam.", "intensity": "rest", "setting": "outdoor", "needs_stable_watch": False, "alert_ok": False},
    {"id": "cek-uv", "name": "Cek indeks UV setempat; pilih tempat teduh dan topi saat UV tinggi.", "intensity": "rest", "setting": "outdoor", "needs_stable_watch": False, "alert_ok": True},
    {"id": "hidrasi", "name": "Minum air putih berkala; siapkan botol dalam jangkauan.", "intensity": "rest", "setting": "indoor", "needs_stable_watch": False, "alert_ok": True},
    {"id": "istirahat-aktif", "name": "Bila badan tidak enak: istirahat total, tunda olahraga, pantau keluhan.", "intensity": "rest", "setting": "indoor", "needs_stable_watch": False, "alert_ok": False},
    {"id": "senam-lansia", "name": "Senam lansia daring 15 menit mengikuti video resmi posyandu.", "intensity": "light", "setting": "indoor", "needs_stable_watch": True, "alert_ok": False},
    {"id": "jalan-sore", "name": "Jalan sore 10 menit di lingkungan rumah yang rata dan terang.", "intensity": "light", "setting": "outdoor", "needs_stable_watch": True, "alert_ok": False},
    {"id": "napas-dalam", "name": "Latihan napas dalam 5 menit: tarik 4 hitungan, hembuskan 6 hitungan.", "intensity": "rest", "setting": "indoor", "needs_stable_watch": False, "alert_ok": True},
]

REST_DEFAULT = "Tanyakan bagaimana perasaan sebelum merencanakan aktivitas hari ini."