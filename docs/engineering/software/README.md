# JagSi · Software engineering

[← Back to the main README](../../../README.md) · Module 1: **Web application**, **well-documented development process (20%)**, **product demo runs smoothly (5%)** · Owners: **Akhnaf**, Software Engineer (frontend) · **Rafi**, Backend Engineer · **Akmal**, QA (tests and acceptance)

JagSi's software has two parts. The first is a **Next.js web app** for the caregiver, mobile first and in Bahasa Indonesia. The second is a **FastAPI backend** that ingests watch data, stores it, runs the models and pushes alerts.

## Why a web application

Module 1 asks for the product type and the reason for choosing it. JagSi is a **responsive web app** because:

- the caregivers are adult children on many phones and laptops, and a URL reaches all of them with nothing to install;
- an emergency must reach every family member at once, and any number of open browser tabs can share one alert WebSocket;
- the department showcases products on its Azure account, and a web app deploys there as one HTTPS origin ([cloud README](../cloud/README.md));
- one codebase served both the 390 px phone layout and the 1440 px desktop layout within a single semester.

## Architecture

```text
frontend/ (Next.js 14 App Router, React 18, TypeScript, Tailwind 3)
  app/            pages            lib/                 components/
  ├─ /            landing          api.ts        REST   EmergencyAlertsProvider (one WebSocket for the app)
  ├─ /setup       Google sign-in,  realtime.ts   WS     EmergencyAlertOverlay  (full-screen SOS / JATUH)
  │               wearer, pairing  useLiveVitals SSE    VitalCard, TrendChart, LiveAiSummary
  ├─ /beranda     today's summary  profileStore  Supabase Auth user metadata
  ├─ /riwayat     history          whatsapp.ts   wa.me links
  ├─ /darurat     emergency centre alarm.ts      Web Audio + Notifications
  ├─ /profil      profile, device
  ├─ /mcu         checkup review
  └─ /faq /terms

backend/app/ (FastAPI, Python 3.12)
  bridge.py       MQTT / Event Grid → validate → store → score
  store.py        SQLite (readings, motion scores, alerts, acks)
  realtime.py     alert WebSocket hub + SSE telemetry
  device_brief.py daily brief      mcu.py  OCR intake      hosted_pairing.py  watch pairing
```

### Pages

| Route | What the caregiver does there |
| --- | --- |
| `/` | Reads what JagSi is and starts setup |
| `/setup` | Signs in with Google, names the caregiver and the wearer, gives consent, types the watch's pairing code, adds MCU results (upload, manual or "none yet") and follows the wrist guide |
| `/beranda` | *Ringkasan hari ini*: watch status, live heart-rate card, vitals, AI brief and recommendations |
| `/riwayat` | *Riwayat kesehatan*: history charts and the trend result |
| `/darurat` | *Pusat darurat*: SOS status, WhatsApp to the emergency contact, 119, alarm and notification settings, alert log |
| `/profil` | *Profil & perangkat*: wearer and caregiver details, emergency contact, medication schedule and reminders, sensor status, MCU results |
| `/mcu` | Reviews and confirms scanned checkup rows |

## Backend API

| Method and path | Purpose |
| --- | --- |
| `GET /api/health` | Ingest mode, watch source, broker state, rejected-message counts |
| `GET /api/devices` · `GET /api/devices/{id}/telemetry/latest` · `…/telemetry/history` | Devices and readings |
| `GET /api/stream` | Server-Sent Events: live telemetry and device status |
| `WS /ws/alerts` | `hello` with every open alert, then `alert` and `alert_ack`. The client sends `{"type":"ack"}`. |
| `GET /api/alerts` · `POST /api/alerts/{alert_id}/ack` | Alert log, and acknowledgement over REST as a fallback |
| `POST /api/devices/{id}/command` | `ping`, `set_interval`, `set_motion`, `ack_alert` to the watch |
| `POST /api/ingest/eventgrid?key=…` | Azure Event Grid webhook |
| `POST /api/devices/{id}/daily-brief` | Daily brief from reviewed MCU rows and `wearer_name` |
| `GET /api/devices/{id}/progress` · `…/cloud-history` | Trend model result and cloud history ([contract](../../cloud-inference.md)) |
| `POST /api/hosted-demo-pair` | Pairs the signed-in caregiver with the code the watch shows (Supabase JWT required) |
| `POST /api/mcu/extract` | Upload and scan an MCU report (signed-in caregiver) |

Full configuration (every `JAGSI_*` variable): [`backend/README.md`](../../../backend/README.md).

## Key features and how they are built

| Feature | Design decision | Code |
| --- | --- | --- |
| **Emergency screen** | One WebSocket for the whole app, so the alert covers whatever page is open. It cannot be closed without *Saya tangani*, and muting only stops the sound. An acknowledgement closes it on every other dashboard. | [`EmergencyAlertsProvider.tsx`](../../../frontend/components/EmergencyAlertsProvider.tsx), [`EmergencyAlertOverlay.tsx`](../../../frontend/components/EmergencyAlertOverlay.tsx), [`useEmergencyAlerts.ts`](../../../frontend/lib/useEmergencyAlerts.ts) |
| **Alarm and notifications** | Browsers allow sound only after a click, so *Aktifkan alarm darurat* unlocks audio and asks for notification permission in one step. A system notification appears when the tab is in the background. | [`alarm.ts`](../../../frontend/lib/alarm.ts), [`AlertSettingsCard.tsx`](../../../frontend/components/AlertSettingsCard.tsx) |
| **WhatsApp to the caregiver** | The emergency contact's number is converted to `wa.me/62…` with a prefilled message that names the wearer and the alert time. The 119 button stays next to it. | [`whatsapp.ts`](../../../frontend/lib/whatsapp.ts), [`EmergencyCallCard.tsx`](../../../frontend/components/EmergencyCallCard.tsx) |
| **Honest data states** | Every live view has loading, empty, error, populated, stale, disconnected and simulated states. Simulated readings carry `SIM`, and a stopped watch shows a watch-off screen instead of old numbers. | [`useLiveVitals.ts`](../../../frontend/lib/useLiveVitals.ts), [`WatchOffOverlay.tsx`](../../../frontend/components/WatchOffOverlay.tsx), [`VitalCard.tsx`](../../../frontend/components/VitalCard.tsx) |
| **Profile without a users table** | Supabase Auth with Google (PKCE). Profile fields live in the user's metadata. A local preview mode keeps them in `localStorage` for demos without sign-in. | [`profileStore.ts`](../../../frontend/lib/profileStore.ts), [`supabaseAuth.ts`](../../../frontend/lib/supabaseAuth.ts) |
| **Daily brief refresh** | No polling. The brief refreshes at 00.00, 09.00, 15.00 and 19.00 WIB while the page is open, or with *Perbarui ringkasan*. It waits for the profile so the right name is used. | [`useAiSummary.ts`](../../../frontend/lib/useAiSummary.ts), [`dailyBrief.ts`](../../../frontend/lib/dailyBrief.ts) |
| **Medication reminders** | The schedule lines must start with a WIB time (`07:00 · …`), and reminders use browser notifications. | [`medicationSchedule.ts`](../../../frontend/lib/medicationSchedule.ts), [`MedicationReminders.tsx`](../../../frontend/components/MedicationReminders.tsx) |
| **Input validation** | Pydantic models refuse multi-line fields, bad dates, oversized lists and over-long values before any inference runs. | [`backend/app/main.py`](../../../backend/app/main.py), [`test_input_validation.py`](../../../backend/app/tests/test_input_validation.py) |

## UI/UX

The design rules are in [`frontend/AGENTS.md`](../../../frontend/AGENTS.md), and the Figma handoff is in [`docs/handoff-rafibusthami-ui-ux.md`](../../handoff-rafibusthami-ui-ux.md).

- **Mobile first.** Layouts are checked at 390, 768 and 1440 px, with no horizontal scrolling.
- **Accessibility.** Contrast of at least 4.5:1 for text and 3:1 for large text and control boundaries. 44 px touch targets, visible keyboard focus, and status always given in text as well as colour. Reduced motion is respected.
- **Caregiver's next decision first.** An active alert outranks routine summaries. Each reading sits with its label, unit, time and status.
- **Red is reserved** for urgent events. Bahasa Indonesia is used throughout the caregiver interface.
- The [low-fidelity wireframes](../../index.md#uiux-design--low-fidelity-wireframe) and use case diagram are in the project portal.

## Quality: tests and CI

| Layer | Tooling | Coverage highlights |
| --- | --- | --- |
| Frontend | Vitest + Testing Library (jsdom), ESLint, `tsc --noEmit`, `next build` | Alert screen and acknowledgement, reconnect, WhatsApp links, vital cards, trend wording, medication schedule, API client |
| Backend | pytest, plus scripted checks for MQTT, Event Grid, alert WebSocket and the cloud mirror | Payload contract, store, realtime hub, Azure ingest, pairing, MCU extraction, daily brief and its validation |
| Firmware | Host C++ tests, sketch type-check | Motion window, direct-method parsing |

GitHub Actions ([`.github/workflows/main.yml`](../../../.github/workflows/main.yml)) runs all three jobs on every pull request and on pushes to `main` and `feat/**`.

```bash
cd frontend && npm ci && npm run lint && npx tsc --noEmit && npm test && npm run build
cd backend && pip install -r requirements-dev.txt && python -m pytest -q
```

## Development process (Git)

Module 1 asks for development documentation using Git. JagSi follows Agile Scrum in two-week sprints, tracked in GitHub Issues and the [project portal](../../index.md#sprint-status).

- **Branches.** Feature work goes on `feat/…`, `fix/…` or `docs/…`, opens a pull request into `development`, and passes CI first. `development` is merged into `main` for releases.
- **Commits.** Commit messages follow `type(scope): short action`, for example `fix(ui): clear stale state after reconnect` ([finalization notes](../../finalization-week.md#evidence-and-commits)).
- **Reviews and evidence.** Each work package has an issue (#20 models and firmware, #21 cloud, #22 dashboard), a pull request and dated evidence in [`docs/evidence/`](../../evidence). Weekly validation: [week 6](../../week6-validation.md), [week 7](../../week7-validation.md), [week 8](../../week8-validation.md).

## Demo guide

For the full scripted rehearsal, see [`docs/new-caregiver-quest-demo.md`](../../new-caregiver-quest-demo.md). The acceptance checklist for the deployment is [`docs/deployed-flow-testing.md`](../../deployed-flow-testing.md).

| Step | Do | Expect |
| --- | --- | --- |
| 1 | Open the live site, then **Siapkan JagSi**, and sign in with a test Google account | `/setup` asks for the caregiver's name |
| 2 | Enter a fictional wearer and relationship, and tick the consent box | The wearer is saved and setup moves to pairing |
| 3 | Run the Wokwi watch and type the `[PAIR]` code from its Serial Monitor | "Siap menerima bacaan" |
| 4 | Upload a fictional MCU report, or choose manual entry or "no results yet". Confirm the rows. | Only confirmed rows appear later in the brief |
| 5 | Open Beranda and move the heart-rate potentiometer in Wokwi | The `SIM` reading changes within seconds |
| 6 | Press **Perbarui ringkasan** | *Kabar <wearer> hari ini.* with the latest reading and its time |
| 7 | Press **Aktifkan alarm darurat** once, then press **SOS** in Wokwi | Full-screen SOS with an alarm, WhatsApp to the emergency contact and *Panggil 119* |
| 8 | Press **Saya tangani** in one tab | The alert closes in every tab, and the watch's LED stops blinking |
| 9 | Stop the Wokwi simulation | The dashboard shows the watch as off, not stale numbers presented as live |
