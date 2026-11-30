"""Shared hosted demo pairing: one code, many signed-in accounts.

The code is provisioned for a deployment, not per device: any Google account may
redeem it against the one configured simulated watch. This locks in the demo
contract (multi-presenter, multi-audience) so a future "single owner" change
fails loudly here instead of breaking the rehearsal silently.
"""

from __future__ import annotations

import asyncio
import hashlib
import sqlite3

import pytest
from fastapi import HTTPException

from app.hosted_pairing import redeem


CODE = "demo-code-for-shared-pairing"
DIGEST = hashlib.sha256(CODE.encode()).hexdigest()


class _Response:
    status_code = 200

    def __init__(self, user_id: str):
        self._user_id = user_id

    def raise_for_status(self) -> None:
        return None

    def json(self):
        return {"id": self._user_id}


class _Client:
    def __init__(self, user_id: str):
        self._user_id = user_id

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return False

    async def get(self, url, headers=None):
        assert headers and headers["Authorization"].startswith("Bearer ")
        return _Response(self._user_id)


def _env(monkeypatch, tmp_path, user_id: str):
    monkeypatch.setenv("JAGSI_HOSTED_PAIRING_SHA256", DIGEST)
    monkeypatch.setenv("JAGSI_SUPABASE_URL", "https://supabase.example")
    monkeypatch.setenv("JAGSI_SUPABASE_PUBLISHABLE_KEY", "pub-key")
    monkeypatch.setenv("JAGSI_LOCAL_VITALS", "1")
    monkeypatch.setattr("app.hosted_pairing.httpx.AsyncClient", lambda timeout=5: _Client(user_id))
    return str(tmp_path / "pairing.db")


def test_same_code_redeemable_by_many_accounts(monkeypatch, tmp_path):
    database = _env(monkeypatch, tmp_path, "presenter")
    asyncio.run(redeem(CODE, "Bearer presenter-token", database))
    # A second, distinct Google account redeems the same code: no conflict.
    monkeypatch.setattr("app.hosted_pairing.httpx.AsyncClient", lambda timeout=5: _Client("audience"))
    asyncio.run(redeem(CODE, "Bearer audience-token", database))

    with sqlite3.connect(database) as connection:
        rows = connection.execute(
            "SELECT digest, user_id FROM hosted_demo_pairing ORDER BY user_id"
        ).fetchall()
    assert rows == [(DIGEST, "audience"), (DIGEST, "presenter")]


def test_same_account_redeem_is_idempotent(monkeypatch, tmp_path):
    database = _env(monkeypatch, tmp_path, "presenter")
    asyncio.run(redeem(CODE, "Bearer presenter-token", database))
    asyncio.run(redeem(CODE, "Bearer presenter-token", database))

    with sqlite3.connect(database) as connection:
        count = connection.execute("SELECT COUNT(*) FROM hosted_demo_pairing").fetchone()[0]
    assert count == 1


def test_wrong_code_rejected_even_when_signed_in(monkeypatch, tmp_path):
    database = _env(monkeypatch, tmp_path, "presenter")
    with pytest.raises(HTTPException) as exc:
        asyncio.run(redeem("wrong-code-for-shared-pairing", "Bearer presenter-token", database))
    assert exc.value.status_code == 409


def test_missing_bearer_token_rejected(monkeypatch, tmp_path):
    database = _env(monkeypatch, tmp_path, "presenter")
    with pytest.raises(HTTPException) as exc:
        asyncio.run(redeem(CODE, "", database))
    assert exc.value.status_code == 401


def test_wokwi_watch_also_allows_shared_pairing(monkeypatch, tmp_path):
    # The Azure VM can take its readings from the Wokwi watch instead of the
    # backend's own simulated feed. Those readings are fictional too, so the
    # shared code must keep working there.
    database = _env(monkeypatch, tmp_path, "presenter")
    monkeypatch.delenv("JAGSI_LOCAL_VITALS")
    monkeypatch.setenv("JAGSI_HOSTED_WOKWI", "1")
    asyncio.run(redeem(CODE, "Bearer presenter-token", database))

    with sqlite3.connect(database) as connection:
        rows = connection.execute("SELECT user_id FROM hosted_demo_pairing").fetchall()
    assert rows == [("presenter",)]


def test_pairing_is_off_without_a_simulated_watch(monkeypatch, tmp_path):
    database = _env(monkeypatch, tmp_path, "presenter")
    monkeypatch.delenv("JAGSI_LOCAL_VITALS")
    monkeypatch.setenv("JAGSI_HOSTED_WOKWI", "0")
    with pytest.raises(HTTPException) as caught:
        asyncio.run(redeem(CODE, "Bearer presenter-token", database))
    assert caught.value.status_code == 404


# -- Pairing code shown by the watch (Wokwi Serial Monitor) ---------------------

from app.bridge import Bridge
from app.config import settings
from app.hosted_pairing import DEVICE_CODE_TTL_SECONDS, record_device_code
from app.store import Store

WATCH = "jagsi-watch-01"
NOW = 1_800_000_000.0


def _wokwi_env(monkeypatch, tmp_path, user_id: str = "presenter"):
    """Wokwi deployment with no shared code configured: only the watch's code works."""
    database = _env(monkeypatch, tmp_path, user_id)
    monkeypatch.delenv("JAGSI_HOSTED_PAIRING_SHA256")
    monkeypatch.delenv("JAGSI_LOCAL_VITALS")
    monkeypatch.setenv("JAGSI_HOSTED_WOKWI", "1")
    return database


def _redeem(code, database, now=NOW, user="presenter"):
    return asyncio.run(redeem(code, f"Bearer {user}-token", database, device_id=WATCH, now=now))


def test_code_reported_by_the_watch_pairs_an_account(monkeypatch, tmp_path):
    database = _wokwi_env(monkeypatch, tmp_path)
    assert record_device_code(database, WATCH, "K7Q2MX", now=NOW)
    _redeem("K7Q2MX", database)

    with sqlite3.connect(database) as connection:
        rows = connection.execute("SELECT digest, user_id FROM hosted_demo_pairing").fetchall()
    assert rows == [(hashlib.sha256(b"K7Q2MX").hexdigest(), "presenter")]


def test_watch_code_is_typed_leniently(monkeypatch, tmp_path):
    database = _wokwi_env(monkeypatch, tmp_path)
    record_device_code(database, WATCH, "K7Q2MX", now=NOW)
    _redeem(" k7q-2mx ", database)


def test_watch_code_expires_after_ten_minutes(monkeypatch, tmp_path):
    database = _wokwi_env(monkeypatch, tmp_path)
    record_device_code(database, WATCH, "K7Q2MX", now=NOW)
    _redeem("K7Q2MX", database, now=NOW + DEVICE_CODE_TTL_SECONDS - 1)
    with pytest.raises(HTTPException) as caught:
        _redeem("K7Q2MX", database, now=NOW + DEVICE_CODE_TTL_SECONDS + 1, user="audience")
    assert caught.value.status_code == 409


def test_reconnect_does_not_extend_an_old_code(monkeypatch, tmp_path):
    # The watch reports how long its code has left; repeating it after a
    # reconnect keeps the original deadline.
    database = _wokwi_env(monkeypatch, tmp_path)
    record_device_code(database, WATCH, "K7Q2MX", expires_in=30, now=NOW)
    with pytest.raises(HTTPException) as caught:
        _redeem("K7Q2MX", database, now=NOW + 31)
    assert caught.value.status_code == 409


def test_new_code_replaces_the_old_one(monkeypatch, tmp_path):
    database = _wokwi_env(monkeypatch, tmp_path)
    record_device_code(database, WATCH, "K7Q2MX", now=NOW)
    record_device_code(database, WATCH, "PZ4RTA", now=NOW + 5)
    with pytest.raises(HTTPException):
        _redeem("K7Q2MX", database, now=NOW + 6)
    _redeem("PZ4RTA", database, now=NOW + 6)


def test_malformed_code_is_ignored(monkeypatch, tmp_path):
    database = _wokwi_env(monkeypatch, tmp_path)
    record_device_code(database, WATCH, "K7Q2MX", now=NOW)
    for bad in ("ABC", "K7Q2M0", "k7q2mx", 123456, None):
        assert not record_device_code(database, WATCH, bad, now=NOW)
    _redeem("K7Q2MX", database)


def test_code_of_another_device_does_not_pair_this_one(monkeypatch, tmp_path):
    database = _wokwi_env(monkeypatch, tmp_path)
    record_device_code(database, "someone-else", "K7Q2MX", now=NOW)
    with pytest.raises(HTTPException) as caught:
        _redeem("K7Q2MX", database)
    assert caught.value.status_code == 409


def test_shared_code_still_works_next_to_the_watch_code(monkeypatch, tmp_path):
    database = _env(monkeypatch, tmp_path, "presenter")
    record_device_code(database, WATCH, "K7Q2MX", now=NOW)
    _redeem(CODE, database)
    _redeem("K7Q2MX", database, user="presenter")


def test_status_message_stores_the_code_but_never_exposes_it(tmp_path):
    store = Store(tmp_path / "bridge.db")
    events = []
    bridge = Bridge(settings, store, on_event=events.append)
    bridge.dispatch("status", {"device_id": WATCH, "state": "online", "fw": "0.3.0",
                               "pair_code": "K7Q2MX", "pair_code_expires_in": 600})

    with sqlite3.connect(store.path) as connection:
        digest = connection.execute(
            "SELECT digest FROM device_pairing_code WHERE device_id = ?", (WATCH,)).fetchone()[0]
    assert digest == hashlib.sha256(b"K7Q2MX").hexdigest()
    assert "K7Q2MX" not in repr(store.device(WATCH))
    assert "K7Q2MX" not in repr(events)
