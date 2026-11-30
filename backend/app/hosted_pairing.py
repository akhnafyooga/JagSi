"""Pair a signed-in caregiver account with the deployment's simulated watch.

Like a real smartband, the watch shows a short pairing code on its own screen
(for the Wokwi watch: the Serial Monitor) and reports the same code to the
backend in its status message. The caregiver types that code on /setup. A code
is valid for ten minutes after the watch reported it; the watch makes a new one
on request ("pair") or when the old one runs out.

A deployment-provisioned shared code (JAGSI_HOSTED_PAIRING_SHA256) is still
accepted as a fallback for rehearsals without a running watch.

Either way any signed-in Google account may redeem the code, so every presenter
or audience account can walk the same setup flow against the one configured
simulated watch. It does NOT pair physical hardware and does NOT create
per-account telemetry authorization.
"""
import hashlib
import hmac
import logging
import os
import re
import sqlite3
import time

import httpx
from fastapi import HTTPException

log = logging.getLogger("jagsi.pairing")

# Six characters without look-alikes (no 0/O, 1/I/L), as the firmware makes them.
DEVICE_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
DEVICE_CODE_RE = re.compile(f"^[{DEVICE_CODE_ALPHABET}]{{6}}$")
DEVICE_CODE_TTL_SECONDS = 600


def normalize_device_code(code: str) -> str:
    """'k7q-2mx ' -> 'K7Q2MX': people type codes with spaces, dashes or lower case."""
    return re.sub(r"[\s-]", "", code).upper()


def _digest(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


def _device_code_table(connection: sqlite3.Connection) -> None:
    connection.execute(
        """CREATE TABLE IF NOT EXISTS device_pairing_code (
        device_id TEXT PRIMARY KEY, digest TEXT NOT NULL, expires_at REAL NOT NULL)""")


def record_device_code(database, device_id: str, code, expires_in=None, now=None) -> bool:
    """Stores the code a watch reported in its status message (hash only).

    `expires_in` is the code's remaining lifetime according to the watch, so a
    reconnect that repeats an old code does not extend it. Returns False and
    keeps the previous code when the value is malformed.
    """
    if not isinstance(code, str) or not DEVICE_CODE_RE.match(code):
        log.warning("status from %s carried a malformed pair_code, ignored", device_id)
        return False
    ttl = DEVICE_CODE_TTL_SECONDS
    if isinstance(expires_in, (int, float)) and not isinstance(expires_in, bool):
        ttl = max(0.0, min(float(expires_in), DEVICE_CODE_TTL_SECONDS))
    expires_at = (time.time() if now is None else now) + ttl
    with sqlite3.connect(database) as connection:
        _device_code_table(connection)
        connection.execute(
            """INSERT INTO device_pairing_code (device_id, digest, expires_at) VALUES (?, ?, ?)
               ON CONFLICT(device_id) DO UPDATE SET digest = excluded.digest,
                                                     expires_at = excluded.expires_at""",
            (device_id, _digest(code), expires_at))
    return True


def _current_device_digest(database, device_id, now) -> str:
    """Digest of the watch's code while it is still valid, else ''."""
    if not device_id:
        return ""
    with sqlite3.connect(database) as connection:
        _device_code_table(connection)
        row = connection.execute(
            "SELECT digest, expires_at FROM device_pairing_code WHERE device_id = ?",
            (device_id,)).fetchone()
    if not row or row[1] <= now:
        return ""
    return row[0]


async def require_supabase_user(authorization: str) -> str:
    url = os.getenv("JAGSI_SUPABASE_URL", "").rstrip("/")
    key = os.getenv("JAGSI_SUPABASE_PUBLISHABLE_KEY", "")
    if not url or not key:
        raise HTTPException(503, "Sign-in verification is unavailable.")
    if not authorization.startswith("Bearer "):
        raise HTTPException(401)
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            response = await client.get(url + "/auth/v1/user", headers={
                "apikey": key, "Authorization": authorization,
            })
        if response.status_code in (401, 403):
            raise HTTPException(401)
        response.raise_for_status()
        user_id = response.json()["id"]
    except (httpx.HTTPError, ValueError, KeyError):
        raise HTTPException(503, "Layanan autentikasi tidak tersedia.") from None
    if not isinstance(user_id, str) or not user_id:
        raise HTTPException(503, "Sign-in verification is unavailable.")
    return user_id


def simulated_watch_source():
    """Which fictional watch feeds this deployment, or None for a real device.

    Shared pairing hands one demo watch to any signed-in account, so it is only
    allowed while the readings are fictional: the backend's own simulated feed
    (JAGSI_LOCAL_VITALS) or the Wokwi simulation (JAGSI_HOSTED_WOKWI=1, readings
    arriving through Azure IoT Hub or the MQTT broker).
    """
    if os.getenv("JAGSI_LOCAL_VITALS"):
        return "local"
    if os.getenv("JAGSI_HOSTED_WOKWI", "").strip().lower() in {"1", "true", "yes", "on"}:
        return "wokwi"
    return None


async def redeem(code, authorization, database, device_id=None, now=None):
    """Checks `code` against the watch's current code, then the shared fallback."""
    if not all((os.getenv("JAGSI_SUPABASE_URL"), os.getenv("JAGSI_SUPABASE_PUBLISHABLE_KEY"), simulated_watch_source())):
        raise HTTPException(404)
    user_id = await require_supabase_user(authorization)
    now = time.time() if now is None else now
    digest = ""
    device_digest = _current_device_digest(database, device_id, now)
    if device_digest and hmac.compare_digest(_digest(normalize_device_code(code)), device_digest):
        digest = device_digest
    shared_digest = os.getenv("JAGSI_HOSTED_PAIRING_SHA256", "")
    if not digest and shared_digest and hmac.compare_digest(_digest(code.strip()), shared_digest):
        digest = shared_digest
    if not digest:
        raise HTTPException(409, "Kode tidak berlaku.")
    with sqlite3.connect(database) as connection:
        connection.execute(
            """CREATE TABLE IF NOT EXISTS hosted_demo_pairing (
            digest TEXT, user_id TEXT NOT NULL, redeemed_at TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (digest, user_id))""")
        info = connection.execute("PRAGMA table_info(hosted_demo_pairing)").fetchall()
        cols = [row[1] for row in info]
        if cols == ["digest", "user_id"]:
            connection.execute(
                """CREATE TABLE IF NOT EXISTS hosted_demo_pairing_new (
                digest TEXT, user_id TEXT NOT NULL, redeemed_at TEXT NOT NULL DEFAULT '',
                PRIMARY KEY (digest, user_id))""")
            connection.execute(
                "INSERT OR IGNORE INTO hosted_demo_pairing_new (digest, user_id) "
                "SELECT digest, user_id FROM hosted_demo_pairing")
            connection.execute("DROP TABLE hosted_demo_pairing")
            connection.execute("ALTER TABLE hosted_demo_pairing_new RENAME TO hosted_demo_pairing")
        try:
            from datetime import datetime, timezone
            now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        except Exception:
            now = ""
        connection.execute(
            "INSERT OR IGNORE INTO hosted_demo_pairing (digest, user_id, redeemed_at) "
            "VALUES (?, ?, ?)", (digest, user_id, now))
