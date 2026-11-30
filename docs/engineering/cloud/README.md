# JagSi · Cloud engineering and computer networking

[← Back to the main README](../../../README.md) · Module 1 criteria: **Product implements cloud computing (20%)** and **Product implements computer networking (20%)** · Owner: **Rafi**, Cloud Engineer and Backend Engineer

JagSi is deployed on the department's Azure account, as Module 1 requires. A Wokwi-simulated ESP32 sends data to Azure IoT Hub over MQTT with TLS. Event Grid pushes each message to a FastAPI backend on an Azure virtual machine, and the backend serves the caregiver web app on the same HTTPS origin. Supabase provides Google sign-in and cloud history.

```text
                 MQTT over TLS 1.2, port 8883, X.509 device certificate
ESP32 (Wokwi) ─────────────────────────────────────────────► Azure IoT Hub (F1, japaneast)
      ▲                                                          │ Event Grid
      │ IoT Hub direct method (ack_alert, ping, set_motion…)     │ HTTPS webhook + key
      │                                                          ▼
      └──────────────────────────────────────────── Azure VM (Ubuntu 24.04, ARM64)
                                                    Nginx :443 (Let's Encrypt)
                                                    ├── /api/, /ws/ → FastAPI 127.0.0.1:8000
                                                    └── /*          → Next.js 127.0.0.1:3000
                                                           │ SQLite /var/lib/jagsi
                                                           ▼
caregiver browser ◄── HTTPS, SSE, WSS ──                Supabase (Auth + PostgreSQL history)
```

## Cloud service models used

| Service | Model | What JagSi uses it for |
| --- | --- | --- |
| **Azure IoT Hub** | PaaS | Device identity (X.509), MQTT ingestion over TLS, direct methods back to the watch, connect and disconnect events |
| **Azure Event Grid** | PaaS (serverless events) | Pushes `DeviceTelemetry`, `DeviceConnected` and `DeviceDisconnected` to the backend webhook, so the backend needs no MQTT connection |
| **Azure Virtual Machine** | IaaS | `Standard_B2pts_v2` (ARM64, 2 vCPU, 1 GB), Ubuntu 24.04, static public IP and DNS name, runs Nginx, FastAPI and Next.js as systemd services |
| **Supabase Auth** | SaaS / BaaS | Google OAuth sign-in (PKCE). The caregiver profile is stored in the user's metadata. |
| **Supabase PostgreSQL** | DBaaS | Cloud copy of readings, alerts and trend results for history and the trend model |
| **Wokwi** | SaaS | Runs the ESP32 firmware and the virtual sensors in the browser |

**Live deployment:** https://jagsi-demo-90ab.japaneast.cloudapp.azure.com ([deployment record, 30 Nov 2026](../../evidence/azure-vm-wokwi-2026-11-30.md))

## Computer networking

### Protocols, layer by layer

| Link | Application protocol | Transport and security | Port | Why this protocol |
| --- | --- | --- | --- | --- |
| Watch → IoT Hub | MQTT 3.1.1 publish | TCP + TLS 1.2. The watch checks Azure's root certificate and proves its identity with an X.509 client certificate. | 8883 | Light enough for a microcontroller, keeps one long-lived connection, publish/subscribe |
| IoT Hub → watch | IoT Hub direct method over the same MQTT session | same | 8883 | Request/response with a status code, so the backend knows a command arrived |
| IoT Hub → backend | Event Grid HTTPS POST (Event Grid schema) with a shared webhook key (`?key=`) | HTTPS | 443 | Push delivery with retries, no broker connection to keep open |
| Backend → IoT Hub | REST call to invoke a direct method, signed with the `service` policy (ServiceConnect only) | HTTPS | 443 | Least privilege: the backend can send commands but cannot create or delete devices |
| Browser ↔ VM | REST (JSON) | HTTPS (Let's Encrypt) | 443 | Requests from the app: alert history, acknowledgements, daily brief, pairing |
| VM → browser, live vitals | Server-Sent Events, `/api/stream` | HTTPS | 443 | One-way stream, reconnects automatically |
| VM ↔ browser, alerts | WebSocket, `wss://<host>/ws/alerts` | TLS | 443 | Two-way: the server pushes alerts and the browser sends acknowledgements without polling |
| Backend → Supabase | PostgreSQL wire protocol, session pooler | TLS (`sslmode=require`) | 5432 | Transactions with a cursor, so a half-sent batch rolls back |
| Local development | MQTT to a local broker or `broker.hivemq.com` | plain TCP | 1883 | No-cost fallback with dummy data only ([contract §1](../../mqtt-contract.md)) |

### Addressing and naming

- **IP and DNS.** The VM has a static public IP and the Azure DNS name `jagsi-demo-90ab.japaneast.cloudapp.azure.com`. Let's Encrypt issues the certificate for that name. Internally, Nginx reverse-proxies to services that listen only on `127.0.0.1`, so FastAPI and Next.js are never exposed directly.
- **One origin.** The browser calls `https://<host>/api/…` and `wss://<host>/ws/…` on the page's own origin. That removes CORS and mixed-content problems ([VM runbook](../../deploy-azure-vm.md)).
- **Device addressing.** Over IoT Hub the MQTT client ID must equal the device ID, and messages go to `devices/{device_id}/messages/events/…type=<kind>`. On a plain broker the topic tree is `jagsi/abal/v1/{device_id}/{telemetry|motion|event|status|cmd}` ([MQTT contract](../../mqtt-contract.md)).
- **Watch IP.** The watch reports its own IP address and RSSI in its `status` message, for diagnostics.
- **Firewall.** The network security group allows 80 and 443. SSH (22) is allowed only from the operator's IP during a change, and closed again afterwards.

### Reliability on an unreliable network

| Situation | Behaviour |
| --- | --- |
| Watch loses Wi-Fi | Alerts are kept on the watch and sent after reconnecting. The watch re-sends each alert every 5 s, up to 5 times, until the backend sends `ack_alert` (MQTT QoS 0 cannot guarantee delivery by itself). |
| Watch disconnects | IoT Hub's `DeviceDisconnected` event, or the MQTT Last Will on a plain broker, marks the watch offline on the dashboard. |
| Duplicate delivery | The backend ignores repeats by `event_id`. |
| Browser drops the WebSocket | On reconnect the server's `hello` message carries every alert nobody has acknowledged. |
| Supabase unreachable | The bridge keeps writing to SQLite first. The mirror worker retries after 5, 10, 20 … up to 60 s and catches up 200 rows per transaction. Alerts never wait for the cloud. |
| Payload abuse | Rejected and counted in `/api/health`: a device ID that differs from the authenticated connection, payloads over 16 KB, NaN or Infinity in motion windows, and Event Grid calls without the key. |

## Cloud data flow and storage

| Store | What | Why |
| --- | --- | --- |
| SQLite on the VM (`/var/lib/jagsi`) | Every accepted reading, motion score, alert and acknowledgement | Durable first write that works even when the cloud is down |
| Supabase `public.jagsi_demo_records` ([schema](../../../backend/demo/schema.sql)) | Mirrored readings, alerts and trend results, keyed by `(source_id, kind, record_id)` | Cloud history and the input for the trend model |
| Supabase Auth user metadata | Caregiver name, wearer name, relationship, emergency contact, medication schedule | Per-account profile without a separate users table |

Mirror guarantees ([cloud inference doc](../../cloud-inference.md)): idempotent upserts, a PostgreSQL advisory lock so only one worker runs, a SQLite fingerprint that stops the worker from mixing two databases, and changed alerts (such as a later acknowledgement) updated in place.

## Security

| Control | Where |
| --- | --- |
| X.509 device certificate (self-signed EC P-256, registered by thumbprint) | [`infra/azure/deploy.sh`](../../../infra/azure/deploy.sh) |
| `azure_config.h` with the device's private key is git-ignored and never put in a public Wokwi project | [`firmware/README.md`](../../../firmware/README.md) |
| Event Grid webhook key (the backend refuses to start in Azure mode without one), plus a device ID taken from the authenticated IoT Hub connection | [`backend/app/main.py`](../../../backend/app/main.py), [`backend/app/azure_iot.py`](../../../backend/app/azure_iot.py) |
| Pairing codes stored only as SHA-256 hashes, single use, 10-minute lifetime | [`backend/app/hosted_pairing.py`](../../../backend/app/hosted_pairing.py) |
| HTTPS everywhere, services bound to localhost behind Nginx | [VM runbook](../../deploy-azure-vm.md) |
| **Open gap:** no backend check that a caregiver owns a wearer. Fictional data only. | [Deployed test D09](../../deployed-flow-testing.md) |

## Cost on Azure for Students

| Resource | Tier | Limit and cost |
| --- | --- | --- |
| IoT Hub | F1 (free) | 8,000 messages a day, billed in 0.5 KB blocks. With the motion stream on, the watch uses about 12,600 messages an hour, so about 38–40 minutes a day. With it off, about 4.4 hours. Measured on 28 Nov 2026 ([evidence](../../evidence/azure-iot-hub-2026-11-28.md)). |
| Event Grid | Pay per operation | First 100,000 operations a month free |
| VM | `Standard_B2pts_v2` | Covered by the 750 free hours a month, otherwise about $6 a month. Deallocate when not presenting. |
| Supabase | Free project | — |

The student subscription only allows `japaneast`, `indiasouthcentral`, `indonesiacentral`, `malaysiawest` and `australiaeast`. `japaneast` was used because it offered both IoT Hub and a small VM on 28 Nov 2026.

## Deploy and verify

| Task | Runbook |
| --- | --- |
| Create IoT Hub, device certificate and Event Grid subscription | [`docs/azure-setup.md`](../../azure-setup.md) |
| Create the VM, Nginx, TLS and systemd services | [`docs/deploy-azure-vm.md`](../../deploy-azure-vm.md) |
| Feed the VM from the Wokwi watch through IoT Hub | [`docs/deploy-azure-vm-wokwi.md`](../../deploy-azure-vm-wokwi.md) |
| Alternative hosting (Netlify + Render) | [`docs/deploy-netlify-render.md`](../../deploy-netlify-render.md), [`docs/deploy-azure-vm-render.md`](../../deploy-azure-vm-render.md) |
| Set up the Supabase mirror and trend API | [`docs/cloud-inference.md`](../../cloud-inference.md) |
| Acceptance test on the deployment | [`docs/deployed-flow-testing.md`](../../deployed-flow-testing.md) |

Network and cloud checks in the repository: [`scripts/eventgrid_check.py`](../../../backend/scripts/eventgrid_check.py) (Event Grid delivery), [`scripts/alert_ws_check.py`](../../../backend/scripts/alert_ws_check.py) (alert WebSocket), [`scripts/integration_check.py`](../../../backend/scripts/integration_check.py) (MQTT end to end), [`scripts/cloud_check.py`](../../../backend/scripts/cloud_check.py) (Supabase mirror), [`backend/app/tests/test_azure.py`](../../../backend/app/tests/test_azure.py).

### Results recorded on the live deployment, 30 Nov 2026

| Check | Result |
| --- | --- |
| Wokwi connects to IoT Hub over TLS with X.509 | Pass |
| Event Grid delivers to `https://<vm>/api/ingest/eventgrid` | Pass, subscription state Succeeded |
| Telemetry reaches the VM | 108 telemetry messages and 208 motion windows, 0 rejected |
| Pairing with the code the watch printed | Pass, and an unauthenticated pairing attempt gets 401 |
| Manual SOS from Wokwi, acknowledged from the dashboard | Pass, acknowledged on attempt 1 |
| Watch stops → device shown offline | Pass |
| F1 quota used in the session | 546 of 8,000 messages |
