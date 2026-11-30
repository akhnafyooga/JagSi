"""JagSi backend API.

Serves the caregiver dashboard with what the device actually sent, instead of the
mock data the frontend has been using since issue #12.

    uvicorn app.main:app --reload --port 8000     (run from backend/)

Endpoints
    GET  /api/health                             bridge and classifier status
    GET  /api/devices                            known devices and last contact
    GET  /api/devices/{id}/telemetry/latest      newest reading, dashboard-shaped
    GET  /api/devices/{id}/telemetry/history     recent readings for the charts
    GET  /api/alerts                             recent alerts, newest first
    POST /api/alerts/{alert_id}/ack              acknowledge, stops device re-sends
    POST /api/devices/{id}/command               ping / set_interval / set_motion
    GET  /api/stream                             server-sent events, live push

Week 7
    POST /api/ingest/eventgrid?key=...           Azure IoT Hub messages via Event Grid (#8)
    GET  /api/devices/{id}/summary               AI health summary, Gemini or rules (#10)
    POST /api/devices/{id}/chat                  caregiver question about the data (#10)
    GET  /api/recording                          labelled recording status (#9)
    POST /api/recording/start | /api/recording/stop

Week 8
    WS   /ws/alerts                              emergency alerts pushed instantly, and
                                                 the caregiver's acknowledgement sent back (#13)

Week 9 (issue #21, Supabase cloud and trend inference, see demo/cloud.py)
    GET  /api/devices/{id}/progress              trend-model result over the last 60 cloud readings
    GET  /api/devices/{id}/cloud-history         readings as stored in Supabase
    GET  /api/cloud/status                       cloud row counts and the mirror cursor
"""

from __future__ import annotations

import asyncio
import hmac
import json
import logging
import os
import secrets
import time
from uuid import uuid4
from contextlib import asynccontextmanager, suppress
from typing import Any, Dict, List, Optional

from fastapi import Body, FastAPI, HTTPException, Query, Request, WebSocket, WebSocketDisconnect
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, StreamingResponse

from .ai_summary import HealthAssistant
from .azure_iot import DirectMethodSender, EventGridError, parse_eventgrid
from .bridge import Bridge
from .config import settings
from .realtime import ALERT_EVENTS, Hub
from .recorder import SUGGESTED_LABELS, MotionRecorder, RecordingError
from .store import Store, utcnow
from .vitals import telemetry_to_vitals
from demo.cloud import WINDOW_ROWS, TrendConfig, TrendModelUnavailable, predict, router as cloud_router

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("jagsi.api")

store = Store(settings.db_path)
hub = Hub()
demo_controls = {}
demo_codes = {}


def _publish(event: Dict[str, Any]) -> None:
    """Fans an update out to every SSE stream and alert WebSocket.

    Safe to call from any thread; see app/realtime.py for why that matters.
    """
    event.setdefault("at", utcnow())
    if event.get("type") == "alert" and isinstance(event.get("data"), dict):
        # The bridge hands over the raw row; listeners get the same shape as
        # GET /api/alerts, with vitals as an object rather than a JSON string.
        event = {**event, "data": _shape_alert(event["data"])}
    hub.publish(event)


def _command_sender() -> Optional[DirectMethodSender]:
    if not settings.azure:
        return None
    if not settings.azure_iothub_hostname or not settings.azure_service_key:
        raise RuntimeError(
            "JAGSI_INGEST=azure needs JAGSI_IOTHUB_HOSTNAME and JAGSI_IOTHUB_POLICY_KEY. "
            "See docs/azure-setup.md."
        )
    if not settings.eventgrid_key:
        raise RuntimeError(
            "JAGSI_INGEST=azure needs JAGSI_EVENTGRID_KEY, otherwise anyone who finds "
            "the webhook URL can post fake telemetry. See docs/azure-setup.md."
        )
    return DirectMethodSender(
        settings.azure_iothub_hostname, settings.azure_service_policy, settings.azure_service_key
    )


recorder = MotionRecorder(settings.recordings_dir)
bridge = Bridge(settings, store, on_event=_publish, command_sender=_command_sender(), recorder=recorder)
assistant = HealthAssistant(store, settings)


@asynccontextmanager
async def lifespan(app: FastAPI):
    profile = os.getenv("JAGSI_LOCAL_VITALS")
    if profile and os.getenv("JAGSI_HOSTED_WOKWI", "").strip().lower() in {"1", "true", "yes", "on"}:
        # Both would write readings for the same device id into the same table.
        raise RuntimeError(
            "JAGSI_LOCAL_VITALS and JAGSI_HOSTED_WOKWI are both set. Pick one watch source; "
            "see docs/deploy-azure-vm-wokwi.md."
        )
    if profile:
        from .simulated_vitals import PROFILES, stream

        if profile not in PROFILES or not os.getenv("JAGSI_DB_PATH"):
            raise RuntimeError("Set a valid JAGSI_LOCAL_VITALS profile and a dedicated JAGSI_DB_PATH.")
        seed_text = os.getenv("JAGSI_LOCAL_VITALS_SEED")
        seed = int(seed_text) if seed_text is not None else None
        bridge.attach_loop(asyncio.get_running_loop())
        demo_controls["profile"] = profile
        task = asyncio.create_task(stream(store, _publish, settings.device_id, demo_controls, seed))
        try:
            yield
        finally:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
        return
    bridge.attach_loop(asyncio.get_running_loop())
    bridge.start()
    try:
        yield
    finally:
        bridge.stop()


app = FastAPI(title="JagSi API", version="0.2.0", lifespan=lifespan)
from app.mcu import router as mcu_router

app.include_router(cloud_router)
app.include_router(mcu_router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/devices/{device_id}/local-progress")
def local_progress(device_id: str) -> Dict[str, Any]:
    if device_id != settings.device_id:
        raise HTTPException(404, "Unknown device")
    rows = store.telemetry_history(device_id, WINDOW_ROWS)
    try:
        return predict(rows, TrendConfig.from_env())
    except TrendModelUnavailable as exc:
        raise HTTPException(503, "Trend model unavailable") from exc


def _watch_source() -> str:
    from .hosted_pairing import simulated_watch_source

    return simulated_watch_source() or "device"


@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "server_time": utcnow(),
        "ingest": settings.ingest_mode,
        # "local": the backend generates the readings itself and ingest is idle.
        # "wokwi": readings come from the Wokwi watch through `ingest`.
        "watch_source": _watch_source(),
        "broker": (
            settings.azure_iothub_hostname
            if settings.azure
            else f"{settings.mqtt_host}:{settings.mqtt_port}"
        ),
        "subscribed_to": [] if settings.azure else [t for t, _ in settings.subscribe_topics],
        "ai_model": assistant.model_label,
        "recording": recorder.status()["active"],
        "subscribers": hub.count(),
        "alert_sockets": hub.count(ALERT_EVENTS),
        "bridge": bridge.stats,
    }


@app.get("/api/devices")
def devices() -> Dict[str, Any]:
    return {"devices": store.devices()}


@app.get("/api/devices/{device_id}/telemetry/latest")
def latest_telemetry(device_id: str) -> Dict[str, Any]:
    row = store.latest_telemetry(device_id)
    if row is None:
        raise HTTPException(
            status_code=404,
            detail=(
                f"no telemetry stored for {device_id} yet. Check that the device is "
                "publishing and that /api/health shows the bridge connected."
            ),
        )
    device = store.device(device_id) or {}
    return {
        "device_id": device_id,
        "received_at": row["received_at"],
        "timestamp": row["timestamp"],
        "ts_source": row["ts_source"],
        "simulated": bool(row["simulated"]),
        "device_state": device.get("state"),
        "vitals": telemetry_to_vitals(row),
        "raw": row,
    }


@app.get("/api/devices/{device_id}/telemetry/history")
def telemetry_history(device_id: str, limit: int = 60) -> Dict[str, Any]:
    limit = max(1, min(limit, 500))
    rows = store.telemetry_history(device_id, limit)
    return {
        "device_id": device_id,
        "count": len(rows),
        "points": [
            {
                "received_at": r["received_at"],
                "heart_rate": r["heart_rate"],
                "spo2": r["spo2"],
                "body_temperature": r["body_temperature"],
                "accel_peak_g": r["accel_peak_g"],
                "simulated": bool(r["simulated"]),
            }
            for r in rows
        ],
    }


@app.get("/api/alerts")
def alerts(limit: int = 20, device_id: Optional[str] = None) -> Dict[str, Any]:
    limit = max(1, min(limit, 200))
    return {"alerts": [_shape_alert(row) for row in store.recent_alerts(limit=limit, device_id=device_id)]}


def _shape_alert(row: Dict[str, Any]) -> Dict[str, Any]:
    """Turns the stored vitals_json string into an object, for every alert output."""
    row = dict(row)
    raw = row.pop("vitals_json", None)
    try:
        row["vitals"] = json.loads(raw) if raw else None
    except json.JSONDecodeError:
        row["vitals"] = None
    return row


class UnknownAlert(LookupError):
    pass


def _acknowledge(alert_id: str, via: str) -> Dict[str, Any]:
    """Marks an alert handled, tells the watch, and tells every open dashboard.

    Shared by POST /api/alerts/{id}/ack and the WebSocket "ack" message so both
    paths behave the same. May block on an Azure direct method, so async callers
    run it in the threadpool.
    """
    alert = store.alert(alert_id)
    if alert is None:
        raise UnknownAlert(alert_id)

    already = alert["status"] == "acknowledged"
    store.acknowledge_alert(alert_id)
    # Only a device-raised event needs the ack; an ML alert was never waiting on
    # one. Re-sending it for an alert that was already handled is harmless and
    # stops a watch that missed the first ack from repeating the alarm.
    sent = False
    if alert["source"] == "device_rule":
        sent = bridge.send_command(alert["device_id"], {"cmd": "ack_alert", "event_id": alert_id})
    _publish(
        {
            "type": "alert_ack",
            "data": {"alert_id": alert_id, "device_id": alert["device_id"], "via": via, "acked_at": utcnow()},
        }
    )
    return {
        "alert_id": alert_id,
        "status": "acknowledged",
        "already_acknowledged": already,
        "ack_sent_to_device": sent,
    }


@app.post("/api/alerts/{alert_id}/ack")
def acknowledge(alert_id: str) -> Dict[str, Any]:
    try:
        return _acknowledge(alert_id, via="api")
    except UnknownAlert:
        raise HTTPException(status_code=404, detail=f"unknown alert {alert_id}")


_ALLOWED_COMMANDS = {"ping", "set_interval", "set_motion", "ack_alert"}


@app.post("/api/devices/{device_id}/command")
def send_command(device_id: str, command: Dict[str, Any] = Body(...)) -> Dict[str, Any]:
    cmd = command.get("cmd")
    if cmd not in _ALLOWED_COMMANDS:
        raise HTTPException(
            status_code=400,
            detail=f"cmd must be one of {sorted(_ALLOWED_COMMANDS)}, got {cmd!r}",
        )
    if not bridge.send_command(device_id, command):
        detail = (
            "device did not answer the direct method (offline or busy)"
            if settings.azure
            else "broker unreachable, command not sent"
        )
        raise HTTPException(status_code=503, detail=detail)
    return {"device_id": device_id, "sent": command}


# -- Azure IoT Hub via Event Grid (issue #8) ---------------------------------
@app.post("/api/ingest/eventgrid")
async def ingest_eventgrid(request: Request, key: str = Query("")) -> Any:
    """Receives IoT Hub events that Event Grid delivers to this webhook.

    Event Grid first sends a SubscriptionValidationEvent; answering with its
    validationCode proves we own the endpoint. After that, each POST is a batch
    of DeviceTelemetry / DeviceConnected / DeviceDisconnected events.
    """
    if not settings.azure:
        raise HTTPException(status_code=404, detail="Event Grid ingest is off (JAGSI_INGEST is not azure)")
    if not hmac.compare_digest(key, settings.eventgrid_key):
        raise HTTPException(status_code=401, detail="wrong or missing key")
    try:
        events = await request.json()
    except ValueError:
        raise HTTPException(status_code=400, detail="body is not JSON")
    try:
        delivery = parse_eventgrid(events)
    except EventGridError as exc:
        log.warning("Event Grid delivery refused: %s", exc)
        raise HTTPException(status_code=400, detail=str(exc))

    if delivery.validation_code:
        log.info("Event Grid subscription validated")
        return {"validationResponse": delivery.validation_code}

    for kind, payload in delivery.messages:
        try:
            bridge.dispatch(kind, payload)
        except Exception:
            # One bad message must not make Event Grid retry the whole batch.
            log.exception("handler for %s from %s failed", kind, payload.get("device_id"))
    return {"accepted": len(delivery.messages), "skipped": delivery.skipped}


# -- AI health summary and chat (issue #10) ----------------------------------
from datetime import date
from pydantic import BaseModel, Field, ConfigDict, field_validator
from .device_brief import device_brief


class ReviewedLab(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    label: str = Field(min_length=1, max_length=120)
    value: str = Field(min_length=1, max_length=48)
    unit: str = Field(default="", max_length=32)
    flag: str = Field(default="", max_length=16)


    @field_validator("label", "value", "unit", "flag")
    @classmethod
    def single_line(cls, value):
        if any(ord(char) < 32 for char in value):
            raise ValueError("Reviewed fields must be single-line text.")
        return value


class BriefInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    reviewed_rows: list[ReviewedLab] = Field(default_factory=list, max_length=100)
    lab_date: Optional[date] = None
    # The wearer's name from the caregiver's profile. Without it the brief
    # falls back to JAGSI_ELDER_NAME.
    wearer_name: Optional[str] = Field(default=None, max_length=100)

    @field_validator("wearer_name")
    @classmethod
    def single_line_name(cls, value):
        if value is not None and any(ord(char) < 32 for char in value):
            raise ValueError("wearer_name must be single-line text.")
        return value or None


@app.post("/api/devices/{device_id}/daily-brief")
def daily_health_brief(device_id: str, body: BriefInput):
    return device_brief(store, device_id, body.wearer_name or settings.elder_name,
                        [row.model_dump() for row in body.reviewed_rows],
                        body.lab_date.isoformat() if body.lab_date else None)


@app.get("/api/devices/{device_id}/summary")
def health_summary(device_id: str, refresh: bool = False) -> Dict[str, Any]:
    return assistant.summary(device_id, force=refresh)


@app.post("/api/devices/{device_id}/chat")
def health_chat(device_id: str, body: Dict[str, Any] = Body(...)) -> Dict[str, Any]:
    question = body.get("question")
    if not isinstance(question, str) or not question.strip():
        raise HTTPException(status_code=400, detail="question must be a non-empty string")
    history = body.get("history") if isinstance(body.get("history"), list) else None
    return assistant.chat(device_id, question, history)


# -- labelled motion recording (issue #9) ------------------------------------
@app.get("/api/recording")
def recording_status() -> Dict[str, Any]:
    return {**recorder.status(), "suggested_labels": SUGGESTED_LABELS, "directory": settings.recordings_dir}


@app.post("/api/recording/start")
def recording_start(body: Dict[str, Any] = Body(...)) -> Dict[str, Any]:
    try:
        session = recorder.start(
            label=body.get("label", ""),
            subject=body.get("subject", ""),
            device_id=body.get("device_id"),
            note=str(body.get("note", ""))[:200],
        )
    except RecordingError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return session


@app.post("/api/recording/stop")
def recording_stop() -> Dict[str, Any]:
    try:
        return recorder.stop()
    except RecordingError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/stream")
async def stream(request: Request) -> StreamingResponse:
    """Server-sent events, so the dashboard updates without polling.

    SSE for telemetry: that traffic is one-directional (device to caregiver), it
    survives proxies that mangle upgrades, and the browser reconnects on its own.
    Emergency alerts also have /ws/alerts (below), because there the caregiver
    has to answer.
    """
    sub = hub.subscribe()
    queue = sub.queue

    async def generator():
        try:
            yield f"event: hello\ndata: {json.dumps({'at': utcnow()})}\n\n"
            while True:
                if await request.is_disconnected():
                    break
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=15.0)
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"   # keeps idle proxies from closing us
                    continue
                yield f"event: {event['type']}\ndata: {json.dumps(event['data'], default=str)}\n\n"
        finally:
            hub.unsubscribe(sub)

    return StreamingResponse(
        generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


# -- emergency alerts over WebSocket (issue #13) ------------------------------
WS_PING_SECONDS = 20.0
WS_MAX_MESSAGE = 1024


def _origin_allowed(origin: Optional[str]) -> bool:
    """Blocks cross-site WebSocket hijacking.

    Browsers do not apply CORS to WebSockets, so without this check any page the
    caregiver happens to open could connect and acknowledge (silence) a fall
    alert. A missing Origin means a non-browser client (tests, scripts), which
    cannot be driven by a malicious page.
    """
    if origin is None:
        return True
    return "*" in settings.cors_origins or origin.rstrip("/") in settings.cors_origins


def _open_alerts(limit: int = 20) -> List[Dict[str, Any]]:
    return [_shape_alert(a) for a in store.open_alerts(limit=limit)]


@app.websocket("/ws/alerts")
async def alert_socket(ws: WebSocket) -> None:
    """Pushes every new fall / SOS alert the moment it is stored.

    Server to dashboard
        {"type": "hello",     "data": {"at": ..., "open_alerts": [...]}}
        {"type": "alert",     "data": <alert>}           new emergency
        {"type": "alert_ack", "data": {"alert_id", ...}} handled (by anyone)
        {"type": "ack_result","data": {...}}             answer to this client's ack
        {"type": "pong"} / {"type": "ping"}
        {"type": "error",     "data": {"message": ...}}

    Dashboard to server
        {"type": "ack", "alert_id": "..."}   caregiver pressed "Saya tangani"
        {"type": "ping"}

    The hello snapshot means a dashboard that reconnects (phone woke up, Wi-Fi
    dropped) still sees an alert that fired while it was away.
    """
    if not _origin_allowed(ws.headers.get("origin")):
        # 1008 = policy violation. Closing before accept() refuses the upgrade.
        await ws.close(code=1008)
        return

    await ws.accept()
    sub = hub.subscribe(ALERT_EVENTS)
    try:
        await ws.send_json({"type": "hello", "data": {"at": utcnow(), "open_alerts": _open_alerts()}})

        async def pump_out() -> None:
            while True:
                try:
                    event = await asyncio.wait_for(sub.queue.get(), timeout=WS_PING_SECONDS)
                except asyncio.TimeoutError:
                    # Keeps idle NATs and proxies from dropping the socket, and
                    # lets the browser notice a dead connection.
                    await ws.send_json({"type": "ping", "data": {"at": utcnow()}})
                    continue
                await ws.send_text(json.dumps({"type": event["type"], "data": event.get("data")}, default=str))

        async def pump_in() -> None:
            while True:
                raw = await ws.receive_text()
                if len(raw) > WS_MAX_MESSAGE:
                    await ws.send_json({"type": "error", "data": {"message": "message too large"}})
                    continue
                try:
                    msg = json.loads(raw)
                except json.JSONDecodeError:
                    await ws.send_json({"type": "error", "data": {"message": "message is not JSON"}})
                    continue
                kind = msg.get("type") if isinstance(msg, dict) else None
                if kind == "ping":
                    await ws.send_json({"type": "pong", "data": {"at": utcnow()}})
                elif kind == "ack":
                    alert_id = msg.get("alert_id")
                    if not isinstance(alert_id, str) or not alert_id or len(alert_id) > 100:
                        await ws.send_json({"type": "error", "data": {"message": "ack needs an alert_id"}})
                        continue
                    try:
                        result = await run_in_threadpool(_acknowledge, alert_id, "websocket")
                    except UnknownAlert:
                        await ws.send_json(
                            {"type": "error", "data": {"message": f"unknown alert {alert_id}", "alert_id": alert_id}}
                        )
                        continue
                    await ws.send_json({"type": "ack_result", "data": result})
                else:
                    await ws.send_json({"type": "error", "data": {"message": f"unknown message type {kind!r}"}})

        tasks = [asyncio.create_task(pump_out()), asyncio.create_task(pump_in())]
        done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        for task in pending:
            task.cancel()
        for task in done:
            exc = task.exception()
            if exc is not None and not isinstance(exc, WebSocketDisconnect):
                log.warning("alert socket closed: %r", exc)
    except WebSocketDisconnect:
        pass
    finally:
        hub.unsubscribe(sub)



def require_demo_console(request: Request):
    if (os.getenv("JAGSI_LOCAL_VITALS") is None or os.getenv("JAGSI_DEMO_CONSOLE") != "1"
            or not request.client or request.client.host not in {"127.0.0.1", "::1"}
            or request.headers.get("host") not in {"127.0.0.1:8013", "localhost:8013"}):
        raise HTTPException(404)


@app.get("/demo-console", response_class=HTMLResponse)
def demo_console(request: Request):
    require_demo_console(request)
    return """<!doctype html><html lang="id"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>JagSi · Simulasi presentasi</title>
<style>
body{background:#f6f1fa;color:#24133d;font:16px system-ui;margin:0;padding:32px}
main{max-width:660px;margin:auto}section{background:white;border-radius:18px;padding:20px;margin:16px 0}
button{background:#6a3de8;color:white;border:0;border-radius:8px;font:inherit;padding:12px;margin:4px}
button:focus-visible{outline:3px solid #24133d;outline-offset:2px}
output{display:block;min-height:2rem;overflow-wrap:anywhere}
</style><main><h1>Simulasi presentasi JagSi</h1><p>Semua bacaan dan peringatan dari panel ini adalah simulasi.</p>
<section><h2>Bacaan jam</h2><button data-action="stable">Stabil / lanjutkan</button>
<button data-action="attention">Perlu perhatian</button><button data-action="critical">Kritis</button>
<button data-action="paused">Jeda bacaan</button></section>
<section><h2>Peringatan</h2><button data-action="fall">Simulasikan jatuh</button>
<button data-action="sos">Simulasikan SOS</button></section>
<section><h2>Pemasangan</h2><button data-action="pairing">Buat kode smartband</button></section>
<output aria-live="polite"></output></main>
<script>
document.querySelectorAll('button').forEach(button => button.onclick = async () => {
  const output = document.querySelector('output');
  button.disabled = true;
  try {
    const response = await fetch('/demo-console/' + button.dataset.action, {
      method: 'POST', headers: {'X-JagSi-Console': '1'}
    });
    if (!response.ok) throw new Error('Aksi simulasi gagal');
    const result = await response.json();
    output.textContent = result.code ? 'Kode sekali pakai (5 menit): ' + result.code : 'Aktif: ' + result.status;
  } catch (error) { output.textContent = error.message; }
  finally { button.disabled = false; }
});
</script></html>"""


@app.post("/demo-console/{action}")
def demo_action(action: str, request: Request):
    require_demo_console(request)
    if request.headers.get("x-jagsi-console") != "1" or request.headers.get("origin") not in {
        "http://127.0.0.1:8013", "http://localhost:8013"
    }:
        raise HTTPException(403)
    if action in {"stable", "attention", "critical", "paused"}:
        demo_controls["profile"] = action
    elif action in {"fall", "sos"}:
        alert_id = str(uuid4())
        store.insert_alert(alert_id=alert_id, device_id=settings.device_id, alert_type="fall_detected" if action == "fall" else "manual_sos",
                           source="presentation_simulation")
        _publish({"type": "alert", "data": store.alert(alert_id)})
    elif action == "pairing":
        code = secrets.token_urlsafe(12)
        demo_codes.clear()
        demo_codes[code] = time.monotonic() + 300
        return {"code": code}
    else:
        raise HTTPException(404)
    return {"status": action}


@app.post("/api/demo-pair")
async def demo_pair(request: Request):
    require_demo_console(request)
    if request.headers.get("origin") not in settings.cors_origins:
        raise HTTPException(403)
    body = await request.json()
    code = body.get("code") if isinstance(body, dict) else None
    expiry = demo_codes.pop(code, None) if isinstance(code, str) else None
    if expiry is None or expiry <= time.monotonic():
        raise HTTPException(409, "Kode tidak berlaku.")
    return {"device_id": settings.device_id, "simulated": True}

class HostedPairingInput(BaseModel):
    # 6 characters from the watch, or the 20-32 character shared fallback code.
    code: str = Field(min_length=6, max_length=32)


@app.post("/api/hosted-demo-pair")
async def hosted_demo_pair(body: HostedPairingInput, request: Request):
    from .hosted_pairing import redeem

    await redeem(body.code, request.headers.get("authorization", ""), store.path,
                 device_id=settings.device_id)
    return {"device_id": settings.device_id, "simulated": True}
