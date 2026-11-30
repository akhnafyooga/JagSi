# Deployment handoff: presentation console against the Azure VM

**Owner:** RafiBusthami (deployment). **Review:** Akhnaf for the backend gate, Akmal for the console-to-screen walkthrough. **Scope:** deployment configuration only. No application code change is required to make the console work.

> **Status 30 November 2026.** The VM now runs `8368c76` in Wokwi mode (route A of
> [`deploy-azure-vm-wokwi.md`](deploy-azure-vm-wokwi.md)): readings come from the
> Wokwi watch through IoT Hub, and `JAGSI_LOCAL_VITALS` is removed. Two things in
> this handoff no longer apply in that mode:
>
> - **The console is off.** `require_demo_console` needs `JAGSI_LOCAL_VITALS`, so
>   `/demo-console` is 404 even through the tunnel. Drive the demo from Wokwi
>   instead, or restore `/etc/jagsi/backend.env.simulated` to use the console.
> - **Pairing uses the code the watch shows** (PR #49), not the shared code from
>   task 6. `JAGSI_HOSTED_PAIRING_SHA256` is optional and still accepted as a
>   fallback. B4 and task 6 describe the old flow.
>
> Results: [`evidence/azure-vm-wokwi-2026-11-30.md`](evidence/azure-vm-wokwi-2026-11-30.md).

Verified against `origin/development` `c009c73` on 29 November 2026. The deployed VM ran `db61c26` when this was written; tasks 1 to 8 were applied on 29 November 2026 and the VM now runs `c009c73` (results in section 7).

## 1. What is already verified in the code

| Claim | Evidence |
| --- | --- |
| The console exists and drives the simulator | `backend/app/main.py:573` page, `:609` actions, writes `demo_controls` read by `backend/app/simulated_vitals.py:37` |
| `paused` stops the feed without closing the stream | `simulated_vitals.py:38-40` |
| Fall and SOS are stored with the honest source | `main.py:619-622`, `source="presentation_simulation"` |
| Alerts reach the dashboard over both transports | `main.py:72-82` → `/api/stream` (`:425`) and `/ws/alerts` |
| The browser labels a drill as a drill | `frontend/lib/realtime.ts:85`, `frontend/lib/api.ts:105` |
| The overlay uses the caregiver's wearer name | `frontend/components/EmergencyAlertsProvider.tsx:55` |
| Pausing turns the badge stale after 10 s | `frontend/lib/useLiveVitals.ts:38,127-131` |
| The public site cannot reach the console | Nginx proxies only `/api/` and `/ws/`; `docs/deploy-azure-vm.md:257-259` |

## 2. Blockers

| ID | Blocker | Evidence |
| --- | --- | --- |
| B1 | `JAGSI_DEMO_CONSOLE` is unset on the VM, so the console answers 404 for every caller, including from the VM itself. | `main.py:567`; result 10 in `docs/evidence/azure-vm-deploy-2026-11-28.md` |
| B2 | The gate compares the `Host` header against `127.0.0.1:8013` and `localhost:8013` only. Any tunnel must map local port 8013 to the VM's `127.0.0.1:8000`. Browsing port 8000 returns 404. | `main.py:569` |
| B3 | The VM runs `db61c26`. `d787e2a` (PR #35) and `c009c73` (PR #36) add shared pairing, personal names, honest simulation labels, the `realtime.ts` typecheck fix, authenticated MCU scans and the ARM64-safe `pymupdf`/`pillow` pins. | `git log`; result 1 in `docs/evidence/azure-vm-deploy-2026-11-28.md` |
| B4 | The console's **Buat kode smartband** button cannot feed the hosted app. It writes to `demo_codes`, which only `POST /api/demo-pair` reads. That route requires the 8013 host check plus an `Origin` in `JAGSI_CORS_ORIGINS`. Its 16-character code is also below the hosted endpoint's `min_length=20`. | `main.py:623-627`, `main.py:633-643`, `main.py:645-646` |

B4 is a documentation problem, not a defect to fix: hosted pairing uses the provisioned digest in task 6.

## 3. Tasks

### Task 1: update the VM to the merged revision

```bash
cd ~/JagSi && git fetch origin && git checkout development && git pull --ff-only
git log --oneline -1
git log --oneline -3 | grep -E 'd787e2a|c009c73'
```

**Accept:** `HEAD` is `c009c73` or newer, and both merge commits are present.

### Task 2: install the MCU packages

```bash
cd ~/JagSi/backend
.venv/bin/pip install -r requirements.txt -r requirements-demo.txt
sudo apt-get install -y libgl1
.venv/bin/pip install -r requirements-mcu.txt
.venv/bin/python -c "import fitz, PIL, rapidocr_onnxruntime; print(fitz.__doc__ is not None)"
```

**Accept:** the import prints `True`; `pip show pymupdf` reports 1.26.7 and `pip show pillow` reports 12.1.1. The earlier pins do not install on ARM64.

### Task 3: enable the console and hosted pairing

```bash
sudoedit /etc/jagsi/backend.env
```

Each key must appear once. The file is root-owned, mode 640, group `azureuser`.

```dotenv
JAGSI_DEMO_CONSOLE=1
JAGSI_HOSTED_MCU=1
JAGSI_SUPABASE_URL=https://<project-ref>.supabase.co
JAGSI_SUPABASE_PUBLISHABLE_KEY=sb_publishable_<key>
JAGSI_HOSTED_PAIRING_SHA256=<64-hex digest from task 6>
```

```bash
sudo systemctl restart jagsi-backend
curl -s -o /dev/null -w "%{http_code}\n" -H 'Host: 127.0.0.1:8013' http://127.0.0.1:8000/demo-console
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8000/demo-console
```

**Accept:** `200` with the 8013 `Host` header, `404` without it. Run this from inside the VM before opening a tunnel; it isolates B1 from B2.

### Task 4: raise the upload limit on the HTTPS server block

The runbook shows `client_max_body_size 15m` only in the pre-Certbot port 80 block. Certbot generates a second server block for 443, and that is the one browsers use.

```nginx
location /api/ {
    client_max_body_size 15m;
    ...
}
```

```bash
sudo nginx -t && sudo systemctl reload nginx
```

**Accept:** `nginx -t` is clean and a 10 MB upload to `/api/mcu/extract` returns 401 or 422, never 413.

### Task 5: rebuild the frontend

```bash
cd ~/JagSi/frontend
grep -E 'PAIRING_PREVIEW|MCU_API' .env.local || echo "both unset, correct"
npm ci && npm run build
sudo systemctl restart jagsi-frontend
```

Both variables must stay unset. `frontend/app/setup/AccountSetup.tsx:8,57` then posts to `/api/hosted-demo-pair`, and `frontend/app/mcu/page.tsx:31` stays same-origin. The rebuild is mandatory: PR #35 changed frontend files.

**Accept:** the build completes; `/setup` shows **Lanjutkan dengan Google**, not "Google belum dikonfigurasi".

### Task 6: issue the shared pairing code

Run privately on the VM. The code is 24 characters, inside the endpoint's 20 to 32 range.

```bash
cd ~/JagSi/backend
.venv/bin/python -c 'import hashlib,secrets; c=secrets.token_urlsafe(18); print("Code:",c); print("Digest:",hashlib.sha256(c.encode()).hexdigest())'
```

Put only the digest in `JAGSI_HOSTED_PAIRING_SHA256` and restart `jagsi-backend`. Share only the code, and only with presenters. Rotating the code means editing the env file and restarting again.

**Accept:** two different Google accounts redeem the same code and both reach setup step 4. The same account redeeming twice stays at one row.

### Task 7: open the console through a tunnel

From the presenter's laptop:

```bash
ssh -N -L 8013:127.0.0.1:8000 -i ~/.ssh/jagsi_azure azureuser@jagsi-demo-90ab.japaneast.cloudapp.azure.com
```

Open `http://127.0.0.1:8013/demo-console`. Port 8013 is required, not a preference (B2).

**Accept:** the console page loads at 8013, and `https://jagsi-demo-90ab.japaneast.cloudapp.azure.com/demo-console` still answers 404. The audience URL must not change.

### Task 8: smoke-test the action path

With the tunnel open:

```bash
curl -s -X POST http://127.0.0.1:8013/demo-console/fall -H 'X-JagSi-Console: 1' -H 'Origin: http://127.0.0.1:8013'
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8013/demo-console/fall -X POST -H 'X-JagSi-Console: 1'
```

**Accept:** the first command returns `{"status":"fall"}`; the second returns 403, which confirms the origin guard is still active.

### Task 9: record the results

Fill the table in section 7 and link the evidence. Keep screenshots cropped to omit account addresses and pairing codes, per `docs/deployed-flow-testing.md`.

## 4. Presentation run sheet

Project the Azure site at `/beranda`. Keep the tunnel window on a second screen.

| Console button | Expected on the deployed app |
| --- | --- |
| **Kritis** | Cards turn critical and the trend recomputes within about 2 s |
| **Perlu perhatian**, **Stabil / lanjutkan** | Bands change, counters keep advancing |
| **Jeda bacaan** | No new readings; the freshness badge turns stale after about 10 s; resuming restores fresh readings |
| **Simulasikan jatuh** | Overlay reads **Simulasi jatuh untuk {nama pemakai}** and states that no impact was detected. The log label reads `Simulasi presentasi · bukan sensor`. **Saya tangani** acknowledges it and the state survives a reload |
| **Simulasikan SOS** | Overlay reads **Simulasi SOS untuk {nama pemakai}**. It shows the newest unacknowledged alert and a count of the rest; acknowledge one at a time |
| **Buat kode smartband** | Do not press it. Use the digest from task 6 (B4) |

Hosted journey: `/setup` → Google → caregiver name → wearer name, which is the name the overlay later uses → shared code (Wokwi mode: the 6-character code from the watch's `[PAIR]` line) → `/mcu` upload → **Perbarui ringkasan** on `/beranda`.

## 5. Limits to state on stage

- Hosted pairing is a pre-provisioned digest, not a per-device handshake. The console cannot issue it. In Wokwi mode the watch issues a 10-minute code instead (PR #49); any signed-in account may still redeem it.
- Telemetry has no per-account authorization. Use fictional data only. Result D09 in `docs/deployed-flow-testing.md` is expected to fail.
- The console is reached through a tunnel. It is not a hosted page and must stay unreachable at the public hostname.
- The gate in `require_demo_console` has no automated test. A future edit can break it silently.

## 6. Rollback

Remove `JAGSI_DEMO_CONSOLE=1` from `/etc/jagsi/backend.env` and restart `jagsi-backend`. The console returns to 404, the tunnel becomes useless, and the audience site is unaffected because it never depended on the flag. Leaving `JAGSI_HOSTED_MCU=1` set is safe: the route requires a Supabase session and answers 401 without one.

## 7. Result record

| ID | Check | Pass / Fail / Blocked | Actual result | Evidence |
| --- | --- | --- | --- | --- |
| R1 | VM on `c009c73` or newer | Pass | `HEAD` is `c009c73`; `d787e2a` and `c009c73` are both ancestors | `git log --oneline -1`, `git merge-base --is-ancestor` on the VM, 29 Nov 2026 |
| R2 | MCU imports on ARM64 | Pass | Import prints `True`; pymupdf 1.26.7, pillow 12.1.1. `libgl1` installed. Unused `pymupdf4llm` and `pymupdf-layout` from the earlier pins were removed so `pip check` is clean. A synthetic PNG through `app.mcu.extract` returned glucose 115 mg/dL and HbA1c 6.1 % in 2.1 s, peak about 530 MB | Task 2 commands on the VM |
| R3 | Console 200 on 8013 `Host`, 404 without | Pass | 200 with `Host: 127.0.0.1:8013`, 404 without | Task 3 `curl` from inside the VM |
| R4 | Upload limit on the 443 block | Pass | 10 MB upload to `/api/mcu/extract` returns 401; 16 MB returns 413. The deployed config has a single server block that Certbot extended with `listen 443`, so the `/api/` limit covers HTTPS | `nginx -t` clean; `curl --data-binary` from outside |
| R5 | `/setup` shows Lanjutkan dengan Google | Pass | Button present, no "Google belum dikonfigurasi". Frontend rebuilt at `c009c73` with `PAIRING_PREVIEW` and `MCU_API` unset. Google sign-in round trip confirmed by Akhnaf | Page HTML, 29 Nov 2026 |
| R6 | Two accounts redeem one code | Blocked | Needs two Google test accounts. Digest set once in `backend.env` and matches the 24-character code; `/api/hosted-demo-pair` answers 401 without a session | Pending presenter test |
| R7 | Console reachable at 8013, 404 publicly | Pass | 200 at `http://127.0.0.1:8013/demo-console` through the tunnel; 404 at the public hostname, also with a spoofed `Host: localhost:8013` | `curl`, 29 Nov 2026 |
| R8 | Fall and SOS reach the deployed dashboard | Pass (fall), SOS not run | `{"status":"fall"}`; `/api/alerts` lists `fall_detected`, source `presentation_simulation`, 04:15:44Z. Without `Origin` the action returns 403. Overlay and acknowledgement still to be checked in the browser | Task 8 `curl` through the tunnel |
| R9 | Pause turns the badge stale, resume clears it | Pass (API) | Paused: latest timestamp stayed at 04:15:45Z for 12 s. Stable: fresh again at 04:16:03Z. The badge itself still needs a browser check | `telemetry/latest` before and after |
| R10 | Wokwi mode, watch pairing code (30 Nov) | Pass | VM on `8368c76`, `ingest: azure`, `watch_source: wokwi`; the code from the Wokwi `[PAIR]` line paired an account on `/setup`; console 404 in this mode | [`evidence/azure-vm-wokwi-2026-11-30.md`](evidence/azure-vm-wokwi-2026-11-30.md) |

## 8. Separate code work, not deployment

These need a pull request, not an SSH session. Do not fold them into the deployment.

1. Add `backend/app/tests/test_demo_console.py`: 404 without the flag, 404 for a public `Host`, 200 for `127.0.0.1:8013`, 403 without `X-JagSi-Console`, and a `presentation_simulation` row for fall and SOS.
2. Replace the hard-coded port in `require_demo_console` (`main.py:569`) with an env var such as `JAGSI_CONSOLE_PORT`, so operations can choose the tunnel port.
3. Fold tasks 3 to 7 and the 443 `client_max_body_size` note into `docs/deploy-azure-vm.md`, and tick D04, D05 and D08 in `docs/deployed-flow-testing.md`.
