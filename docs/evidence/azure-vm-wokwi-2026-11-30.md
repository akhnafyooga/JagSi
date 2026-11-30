# Azure VM fed by the Wokwi watch through IoT Hub, 30 November 2026

Route A of [`docs/deploy-azure-vm-wokwi.md`](../deploy-azure-vm-wokwi.md), plus
the watch-shown pairing code from PR #49. Fictional data only: the Wokwi
firmware marks every reading `sim: true`.

## What was deployed

| Item | Value |
|---|---|
| URL | https://jagsi-demo-90ab.japaneast.cloudapp.azure.com |
| Commit | `8368c76` on `development` (Merge pull request #49), includes #42 to #46 and #48 |
| Previous commit | `c009c73` (29 Nov), then `733fa0e` earlier on 30 Nov |
| Backend mode | `JAGSI_INGEST=azure`, `JAGSI_HOSTED_WOKWI=1`, SQLite at `/var/lib/jagsi/jagsi-wokwi.db`; `JAGSI_LOCAL_VITALS` removed |
| Rollback copy | `/etc/jagsi/backend.env.simulated` (the 29 Nov simulated configuration) |
| IoT hub | `jagsi-abal-c47128`, F1, device `jagsi-watch-01` (X.509, thumbprint matches `infra/azure/out/jagsi-watch-01.cert.pem`) |
| Event Grid | subscription `jagsi-backend` → `https://<vm>/api/ingest/eventgrid`, state Succeeded; replaces the 28 Nov Cloudflare tunnel |
| Wokwi | a separate, unsaved copy of the project with firmware 0.2.1 and `azure_config.h`; the presenter was not signed in, so the key was never stored in Wokwi |
| SSH | `ssh-my-ip` opened for the operator's address during each change and closed again afterwards |

## Results

| # | Check | Result |
|---|---|---|
| 1 | Frontend rebuilt, both services restarted | PASS: `next build` clean; `jagsi-backend` and `jagsi-frontend` active |
| 2 | `/api/health` | PASS: `ingest: azure`, `watch_source: wokwi` |
| 3 | Pages `/`, `/beranda`, `/riwayat`, `/darurat`, `/profil`, `/mcu`, `/setup`, `/faq`, `/terms` | PASS: 200. `/monitoring` 307 by design |
| 4 | `/demo-console` | PASS: 404 publicly. It is also 404 on the VM now, because the console requires `JAGSI_LOCAL_VITALS` (`main.py` `require_demo_console`) |
| 5 | Event Grid accepts the VM endpoint | PASS: `deploy.sh eventgrid` got 200 on the empty batch, subscription Succeeded |
| 6 | Wokwi connects to IoT Hub | PASS: `Transport: Azure IoT Hub (TLS + X.509)`, device Connected at 10:59:57Z |
| 7 | Status reaches the VM | PASS: `jagsi-watch-01` `online`, `fw 0.2.1`, at 10:59:57Z |
| 8 | Telemetry reaches the VM | PASS: first reading 11:00:03Z, `simulated: true`, `ts_source: device`; 108 telemetry messages and 208 motion windows scored in the session, 0 messages rejected |
| 9 | Hosted pairing with the code the watch printed | PASS: code from the `[PAIR]` line accepted on `/setup`, "Siap menerima bacaan" shown (presenter, in the browser) |
| 10 | Pairing endpoint without a session | PASS: `POST /api/hosted-demo-pair` 401; a 3-character code 422 |
| 11 | Manual SOS from Wokwi | PASS: `manual_sos`, source `device_rule`, acknowledged on attempt 1 |
| 12 | Device goes offline when Wokwi stops | PASS: IoT Hub Disconnected and device `offline` at 11:07:34Z |

Quota after the session: **546 of 8,000** F1 messages
(`az iot hub show-quota-metrics`), about 8 minutes of Wokwi with the motion
stream on.

## Issues found

- **The first Wokwi run used the public broker.** Without `azure_config.h` in
  the Wokwi project the firmware silently picks the public broker
  (`Transport: public broker`), still prints a pairing code, and the VM (in
  Azure mode) never sees it, so `/setup` answers "Kode tidak cocok". Check the
  `Transport:` line first. Added to the runbook's troubleshooting table.
- **An empty or misnamed header fails the Azure build.** Wokwi reported
  `azure_method.h: No such file or directory` although a tab of that name
  existed; deleting the tab and creating it again with the file's content fixed
  it.
- **Six ML `fall_detected` alerts in an 8-minute session.** Two had confidence
  0.88 and 0.91 with `accel_peak_g` 1.0 (no impact above gravity); four had
  0.23 to 0.25 with peaks of 0.21 to 0.30 g, above the 0.11 threshold. It was
  not recorded whether the presenter moved the MPU6050 sliders at those times.
  **Not resolved:** repeat with the watch untouched and compare with
  `docs/evidence/watch-input-coverage.json` before the presentation.
- **Device timestamps fell behind the server.** `received_at` minus
  `timestamp` grew from 4 s for the first reading to 2 to 3.5 minutes for the
  alerts. A likely cause is the Wokwi simulation running slower than real time
  after the NTP sync, which would make the device clock lag; Event Grid delay
  was not ruled out. **Not resolved.**
- **The presentation console is unavailable in Wokwi mode** (result 4). The
  Wokwi controls replace it: potentiometers for heart rate, SpO₂ and battery,
  `scenario …` in the Serial Monitor, the SOS button, and the MPU6050 for a
  fall. Switch back to the simulated configuration to use the console.

## Not covered

- Screenshots of the Serial Monitor and of `/setup`; add them here with the
  pairing code cropped, per [`deployed-flow-testing.md`](../deployed-flow-testing.md).
- Acknowledging a device alert from the dashboard back to Wokwi
  (`[CMD] direct method ack_alert -> 200`).
- Two different Google accounts redeeming the same watch code.
