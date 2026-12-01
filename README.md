# JagSi - Jaga Lansia

**When an elderly parent falls at home alone, every minute before someone knows counts.** JagSi is a wrist wearable and a caregiver web app. The watch reads heart rate, SpO₂, body temperature and motion. It raises an alert when it detects a fall or when the wearer presses SOS, and the alert reaches the family's phone within seconds. One tap then opens WhatsApp to the family's caregiver, and a second tap calls 119.

## Team and roles

| Name | Student ID | Roles | Owns |
| --- | --- | --- | --- |
| **Rafi Busthami** (leader) | 532760 | Cloud Engineer, Backend Engineer | Azure IoT Hub, Event Grid and VM, Supabase, FastAPI backend and cloud inference ([#21](https://github.com/akhnafyooga/JagSi/issues/21)) |
| Akhnaf Fawzan Yogatrisna | 536720 | AI Engineer, Software Engineer | Fall and trend models, the daily-brief LLM, MCU extraction ([#20](https://github.com/akhnafyooga/JagSi/issues/20)), the Next.js caregiver app |
| Akmal Rafli Fauzan | 533033 | Embedded Hardware Engineer & Integration, QA | ESP32 watch and Wokwi, end-to-end integration, testing and acceptance ([#22](https://github.com/akhnafyooga/JagSi/issues/22)) |

Built by three students for the **Information Engineering Senior Project Practicum (DTETI)**. Module 1 of the practicum requires a real, data-backed problem, a web application that uses **computer networking, cloud computing and artificial intelligence**, and a deployment on the department's Azure account. The sections below follow that module.

| Module 1 item | JagSi |
| --- | --- |
| Try it | [Try it yourself](#try-it-yourself): the Wokwi watch plus the live app, step by step |
| Group | **JagSi** · leader **Rafi Busthami** ([roles](#team-and-roles)) |
| Product name and type | **JagSi (Jaga Lansia)**, a responsive **web application** for caregivers plus a wrist wearable ([why a web app](docs/engineering/software/README.md#why-a-web-application)) |
| Problem, with data | [The problem](#the-problem) |
| Solution and feature design | [The three pillars](#the-three-pillars) · [How it works](#how-it-works) |
| Competitor analysis | [Competitor analysis](#competitor-analysis) |
| Lean Canvas | [Lean Canvas](#lean-canvas) |
| Assessment criteria | [How JagSi meets the assessment criteria](#how-jagsi-meets-the-assessment-criteria) |
| Detailed engineering docs | [Engineering documentation](#engineering-documentation) |

> **Simulation scope.** Every reading shown in this repository and on the demo deployment comes from a simulated ESP32 in [Wokwi](https://wokwi.com) and is labelled `SIM` on screen. The models are trained on synthetic data. JagSi is not a medical device and has not been validated on real patients.

> **Live demo.** https://jagsi-demo-90ab.japaneast.cloudapp.azure.com - Azure VM fed by the Wokwi watch through Azure IoT Hub ([deployment evidence, 30 Nov 2026](docs/evidence/azure-vm-wokwi-2026-11-30.md)). Use a test Google account and fictional data.

<table>
  <tr>
    <td align="center"><img src="docs/assets/readme/beranda.png" width="200" alt="Beranda: live heart-rate card for Ibu Ratna, marked SIM and Normal"><br><sub>Live readings</sub></td>
    <td align="center"><img src="docs/assets/readme/sos.png" width="200" alt="Full-screen SOS alert with Saya tangani, WhatsApp Dimas and Panggil 119 buttons"><br><sub>SOS on the caregiver's phone</sub></td>
    <td align="center"><img src="docs/assets/readme/brief.png" width="200" alt="Ringkasan AI card: Kabar Ibu Ratna hari ini, with the watch reading and its time"><br><sub>Daily brief in Bahasa Indonesia</sub></td>
    <td align="center"><img src="docs/assets/readme/darurat.png" width="200" alt="Pusat darurat page with WhatsApp and 119 call buttons"><br><sub>Pusat darurat</sub></td>
  </tr>
</table>

<sub>Real captures of the app at 390 × 844, fed by the simulated watch. The wearer "Ibu Ratna" and caregiver "Dimas" are fictional.</sub>

## Try it yourself

You need two browser tabs, one for the **watch** and one for the **caregiver's phone**, and about 10 minutes. You don't need to install anything. A phone works for the caregiver side, and a laptop works for both.

| | Open | What it is |
| --- | --- | --- |
| Watch | **[JagSi watch on Wokwi](https://wokwi.com/projects/482109579308281857)** | The simulated ESP32 smartband. It sends readings to Azure IoT Hub. |
| Caregiver app | **https://jagsi-demo-90ab.japaneast.cloudapp.azure.com** | The JagSi web app on the Azure VM. |

> **One watch at a time.** All visitors share one simulated watch (`jagsi-watch-01`). If someone else is already running it, starting a second copy disconnects theirs. Stop the simulation when you're done, because the free IoT Hub tier allows about 2 hours of running time a day.

### 1. Start the watch

1. Open the [Wokwi project](https://wokwi.com/projects/482109579308281857). You don't need to sign in.
2. Press the green **▶ Run** button above the circuit. The first build can take 30 seconds or more.
3. The **Serial Monitor** opens under the circuit. It acts as the watch's screen. Wait until it shows these lines, in this order:

   ```text
   Transport: Azure IoT Hub (TLS + X.509)
   [WIFI] connected
   [MQTT] connected
   [PAIR] Kode pemasangan: K7Q2MX (berlaku 10 menit). Masukkan di halaman Pasangkan smartband; ketik "pair" untuk kode baru.
   ```

   The six characters after `Kode pemasangan:` are the **pairing code** (yours will be different). The code is valid for 10 minutes.

4. If the code has expired, or you can't find it anymore, click the input line at the bottom of the Serial Monitor, type `pair` and press **Enter**. A new `[PAIR]` line appears with a fresh code.

Keep this tab running for the rest of the walkthrough.

### 2. Sign up as a caregiver and pair the watch

In the second tab, open https://jagsi-demo-90ab.japaneast.cloudapp.azure.com and press **Set up JagSi**. The setup page is in Bahasa Indonesia:

| Step | Screen | What to do |
| --- | --- | --- |
| 1 | **Pantau orang tersayang.** | Press **Lanjutkan dengan Google** and sign in. A test Google account is best. |
| 2 | **Akun pengasuh** | Type your display name, then **Simpan dan lanjutkan**. |
| 3 | **Siapa yang memakai JagSi?** | Type a fictional wearer's name (for example *Ibu Sari*), choose the relationship, tick **Pemakai menyetujui pemantauan.** (the wearer agrees to monitoring), then **Simpan profil**. |
| 4 | **Pasangkan smartband** | Type the 6-character code from the newest `[PAIR]` line in the Wokwi Serial Monitor, then **Hubungkan perangkat**. |
| 5 | **Siap menerima bacaan** | The watch is paired. Press **Lanjut ke hasil MCU**. |
| 6 | **Add an MCU report** | Optional. Upload a checkup PDF or photo with fictional data, or press **No results available yet** to skip. |
| 7 | **Wear your JagSi Smartband** | Read the wrist guide, then press **Confirm fit**, then **See live**. |

You land on **Beranda**, where the live readings from the Wokwi watch update every 2 seconds. Each reading is marked `SIM`.

If step 4 says **"Kode tidak cocok atau sudah kedaluwarsa"**, the code is older than 10 minutes or Wokwi was restarted. Type `pair` in the Serial Monitor and use the newest code.

### 3. Make something happen

Do these in the Wokwi tab and watch the caregiver tab:

| Do this on the watch | You see on the caregiver's phone |
| --- | --- |
| Press the **SOS** push button on the circuit, or type `sos` in the Serial Monitor | A full-screen red **SOS** alert with an alarm, with **Saya tangani**, WhatsApp and **Panggil 119** buttons. The watch's red LED blinks. |
| Press **Saya tangani** on the alert | The alert closes on every open screen, and the LED on the watch stops blinking. |
| Click the **MPU6050** sensor and drag an acceleration slider quickly to above 2.5 g, as an impact would, then back | A **fall** alert. The watch's own 2.5 g rule raises it, and the fall-detection model on the server also scores the motion. |
| Turn the **Heart rate** or **SpO2** potentiometer | The Beranda cards and Riwayat chart follow the new value. |
| Type `scenario rising_hr` (or `falling_spo2`, `rising_temperature`) | A 2-minute ramp that the trend model flags. Type `scenario off` to return to the potentiometers. |

Also try **Riwayat** (history), **Ringkasan AI** (the daily brief), **Pusat darurat** and **Profil**.

### 4. When you're done

Press **■ Stop** in Wokwi. IoT Hub then marks the watch as disconnected, and the app shows it as offline.

<sub>Everything here is simulated. Use fictional names and data only. JagSi is not a medical device.</sub>

## The problem

**Indonesia is ageing quickly.** People aged 60 and over were about **12% of the population in 2024**, roughly one in eight Indonesians, according to [BPS, *Statistik Penduduk Lanjut Usia 2024*](https://www.bps.go.id/en/publication/2024/12/31/a00d4477490caaf0716b711d/statistik-penduduk-lanjutusia-2024.html). In the 2010 census the share was 7.59% ([RRI, citing BPS SUPAS 2025](https://berita.rri.co.id/semarang/nasional/2164486/indonesia-masuki-era-penuaan-lansia-tembus-12-persen)).

**The family is the care system.** Most older Indonesians live with or depend on their children. The most common living arrangement is a three-generation household (35.37%), and **83% of older people depend financially on their family** ([GoodStats, citing BPS 2024](https://goodstats.id/article/83-lansia-ri-bergantung-secara-finansial-pada-keluarga-D4shP)). Most of the adult children who look after them also work. During the day the parent is often home alone, or with someone who cannot watch them all the time.

**Falls are the emergency that families fear most, and the numbers back that up.**

| Fact | Source |
| --- | --- |
| About **684,000 people die from falls every year**. Falls are the second leading cause of death from unintentional injury, after road traffic injuries. | [WHO fact sheet: Falls](https://www.who.int/news-room/fact-sheets/detail/falls) |
| Adults **over 60** have the highest number of fatal falls. | [WHO fact sheet: Falls](https://www.who.int/news-room/fact-sheets/detail/falls) |
| **Over 80%** of deaths from falls happen in low- and middle-income countries such as Indonesia. | [WHO fact sheet: Falls](https://www.who.int/news-room/fact-sheets/detail/falls) |
| In a cohort of people over 90, **30% of those who fell and could not get up stayed on the floor for an hour or more**. Lying that long was linked to serious injury, hospital admission and moving into long-term care. | [Fleming & Brayne, *BMJ* 2008](https://www.bmj.com/content/337/bmj.a2227) |

The injury is often not the worst part. The worst part is the time between the fall and the moment someone finds out. A parent who cannot reach a phone, or is too confused to use one, simply waits. JagSi is built to shorten that wait.

### What JagSi changes

| Without JagSi | With JagSi |
| --- | --- |
| The caregiver finds out about a fall at the next phone call or visit. | The fall or SOS opens a full-screen alert with an alarm on every open dashboard. |
| The parent has to unlock a phone and dial a number. | The parent presses one button on the watch, or the watch detects the fall on its own. |
| Siblings each wonder whether someone else has already gone. | One person presses **Saya tangani** ("I'll handle it"). The alert closes on every other screen, and the watch stops re-sending. |
| Health numbers are a pile of readings nobody reads. | A daily brief in Bahasa Indonesia says what the latest readings and confirmed checkup results mean, and when they were taken. |

### Can three students solve it in one semester?

Module 1 asks whether the problem is urgent and whether a solution is feasible in one semester. A wearable that alerts the family is buildable with an ESP32, standard sensors and cloud services the department already provides. Clinical accuracy is not. JagSi therefore scopes the semester to a working **end-to-end system on a simulated watch**: real networking, a real Azure deployment and team-trained models. It also records what still needs physical hardware and real data ([What is real](#what-is-real)).

## The three pillars

1. **Detect.** The ESP32 watch streams vitals every 2 s and a 3 s motion window (30 samples at 10 Hz) every second. A fall classifier scores each window. The physical SOS button raises a `manual_sos` alert directly.
2. **Alert.** Alerts are pushed over a WebSocket, not polled. The alert screen cannot be dismissed without an acknowledgement: muting only stops the sound. It offers WhatsApp to the emergency contact saved in Profil (with a prefilled message naming the wearer and the time) and a `tel:119` call. A dashboard that reconnects receives every alert nobody has handled yet.
3. **Explain.** The Beranda brief combines the latest watch reading with medical checkup (MCU) results the caregiver has reviewed and confirmed. A small local model (Qwen2.5-0.5B with a LoRA adapter, running on the backend) arranges the brief. The backend inserts every name, number, unit and date from the evidence, so the model cannot invent them. If the model fails, the brief falls back to rules and is labelled *Ringkasan otomatis*.

**Guardrails.** Simulated readings carry a `SIM` badge. Readings older than the freshness window are shown as stale rather than live. An active alert takes priority over routine advice. The brief gives no diet restrictions unless confirmed lab results support them.

## How it works

```text
 ESP32 watch (Wokwi)                Backend (FastAPI)                     Caregiver (Next.js)
 MAX30102 · MPU6050 · temp · SOS
        │ MQTT / Azure IoT Hub (X.509)
        ▼
 ┌──────────────┐  Event Grid   ┌──────────────────────────────┐  SSE /api/stream   ┌─────────────────┐
 │ telemetry    │ ────────────► │ validate → SQLite            │ ─────────────────► │ live vitals     │
 │ motion window│               │ fall model scores the window │  WS  /ws/alerts    │ full-screen SOS │
 │ manual SOS   │               │ alert store + ack            │ ─────────────────► │ WhatsApp / 119  │
 └──────────────┘               │ daily brief (local LLM)      │  REST              │ daily brief     │
        ▲                       │ mirror → Supabase (history)  │ ◄───────────────── │ "Saya tangani"  │
        └────── ack_alert ───── └──────────────────────────────┘                    └─────────────────┘
```

1. The watch publishes telemetry, motion windows and device state over MQTT, either locally or to Azure IoT Hub with an X.509 device certificate.
2. Azure Event Grid forwards hub messages to the backend. The backend checks that the device ID and payload match the [MQTT contract](docs/mqtt-contract.md), then writes to SQLite first.
3. The fall model scores each motion window. A fall or SOS becomes an alert that is stored and then broadcast to every open dashboard.
4. A caregiver acknowledges the alert. The backend records it, closes it on every other dashboard and tells the watch to stop re-sending.
5. A separate worker mirrors readings and alerts to Supabase for cloud history and the vital-trend model, so an outage of the cloud database does not stop alerts.
6. Google sign-in (Supabase Auth) holds the caregiver profile: wearer name, relationship, emergency contact and medication schedule.

## How JagSi meets the assessment criteria

| Module 1 criterion | Weight | How JagSi meets it | Details |
| --- | --- | --- | --- |
| Problem formulation and the developed solution | 10% | Problem backed by BPS, WHO and BMJ data. A solution scoped to one semester. Competitor analysis and a Lean Canvas. | [The problem](#the-problem) · [Competitors](#competitor-analysis) · [Lean Canvas](#lean-canvas) |
| **Product implements computer networking** | 20% | MQTT over TLS 1.2 with X.509 device certificates, IoT Hub direct methods, Event Grid HTTPS webhooks, REST, Server-Sent Events and WebSocket (`wss://`) behind an Nginx reverse proxy, with a DNS name and Let's Encrypt. Delivery is reliable over QoS 0 through re-sends and acknowledgements. | [Cloud and networking](docs/engineering/cloud/README.md#computer-networking) · [Embedded networking](docs/engineering/embedded/README.md#networking-on-the-device) |
| **Product implements cloud computing** | 20% | On the department's Azure account: IoT Hub and Event Grid (PaaS) and a virtual machine (IaaS). Supabase Auth and PostgreSQL (SaaS/DBaaS) for sign-in and cloud history, plus Wokwi (SaaS). | [Cloud engineering](docs/engineering/cloud/README.md) |
| **Product implements artificial intelligence** | 20% | Two team-trained Random Forests (fall detection, vital trends), a team-fine-tuned Qwen2.5-0.5B LoRA for the Indonesian daily brief, and OCR for checkup reports. Each has a rule-based fallback. | [AI implementation](docs/engineering/ai/README.md) |
| Product demo runs smoothly | 5% | Scripted demo guide, presenter console, Wokwi scenarios, and fallbacks for cloud or model outages | [Demo guide](docs/engineering/software/README.md#demo-guide) |
| Well-documented development process | 20% | Git with feature branches, pull requests and CI. This README, four engineering READMEs, runbooks, and dated evidence for every claim. | [Development process](docs/engineering/software/README.md#development-process-git) · [Docs](#docs) |
| Engineering design throughout / outputs match outcomes | 5% + 5% | Contracts first ([MQTT](docs/mqtt-contract.md), [cloud](docs/cloud-inference.md)), requirements R01–R13 with owners, and release gates G1–G5 | [Team requirements](docs/wokwi-team-requirements.md) · [Finalization](docs/finalization-week.md) |

## Engineering documentation

Each discipline has its own detailed README. Start here, then follow the link for your area.

| Discipline | Owner and role | What the README covers | Read |
| --- | --- | --- | --- |
| **AI implementation** | Akhnaf · AI Engineer | Fall detection and vital-trend models (data, features, training, results, limits), the daily-brief LLM (LoRA fine-tuning, constrained decoding, grounding, safety rules), MCU OCR extraction | [docs/engineering/ai](docs/engineering/ai/README.md) |
| **Cloud engineering and networking** | Rafi · Cloud Engineer, Backend Engineer | Azure IoT Hub, Event Grid and VM, Supabase, the protocol table layer by layer, addressing, DNS and TLS, reliability, security, cost on Azure for Students, deployment runbooks and live results | [docs/engineering/cloud](docs/engineering/cloud/README.md) |
| **Software engineering** | Akhnaf · Software Engineer (frontend), Rafi · Backend Engineer | Why a web app, Next.js and FastAPI architecture, pages and API, the emergency screen, WhatsApp and alarm design, UI/UX rules, tests and CI, Git workflow, step-by-step demo guide | [docs/engineering/software](docs/engineering/software/README.md) |
| **Embedded hardware engineering** | Akmal · Embedded Hardware Engineer & Integration, QA | ESP32 circuit and pin choices, sensor settings, the 10 Hz scheduler and motion windows, MQTT and TLS on the device, alert re-sends, firmware tests, running it in Wokwi, the open physical-build items | [docs/engineering/embedded](docs/engineering/embedded/README.md) |

## Competitor analysis

| Product | Type | Strengths | Weaknesses for JagSi's users |
| --- | --- | --- | --- |
| **Apple Watch** (fall detection) | Direct | Polished fall detection that can call emergency services and notify emergency contacts | Expensive. Needs an iPhone. Charged daily. Alerts go to phone contacts, not to a shared family dashboard with health context. |
| **Samsung Galaxy Watch** (fall detection, SOS) | Direct | Fall detection and SOS to contacts, broad health sensors | Expensive for many families. Tied to a phone ecosystem. No shared acknowledgement between siblings. |
| **Medical alert pendants** (for example Philips Lifeline) | Direct | One-button help, optional automatic fall detection, a staffed call centre | Mainly sold in the US and Europe, with a monthly subscription. Not built around an Indonesian family or Bahasa Indonesia. |
| **Halodoc, Alodokter** | Indirect | Familiar Indonesian telemedicine and doctor consultations | No continuous monitoring and no fall or SOS alerts. The patient has to start the contact. |
| **WhatsApp family groups and phone calls** | Indirect (status quo) | Free and already used by every family | Only works if the parent can reach and use a phone after a fall |

**Where JagSi differs:** it works with the phones the family already has, is in Bahasa Indonesia, has one shared alert with a single *Saya tangani*, offers WhatsApp to the family caregiver and 119 in one tap, and puts readings and confirmed checkup results in context. Its weaknesses are just as clear: there is no physical device yet, and its false-alarm rate is too high for real use ([What is real](#what-is-real)).

## Lean Canvas

| Block | JagSi |
| --- | --- |
| **Problem** | 1. Nobody knows when a parent falls at home alone, and long lies cause serious harm. 2. The parent may be unable to call for help after a fall. 3. Families get raw health numbers they cannot interpret. |
| **Customer segments** | Working adult children in Indonesia caring for a parent aged 60+. *Early adopters:* families whose parent has fallen before or is often home alone. |
| **Unique value proposition** | *Tahu dalam hitungan detik saat orang tua butuh bantuan* (know within seconds when your parent needs help), in Bahasa Indonesia, on the family's own phones. |
| **Solution** | 1. Fall detection and an SOS button on the watch. 2. A full-screen shared alert with WhatsApp and 119. 3. A daily brief from live readings and confirmed checkup results. |
| **Channels** | Posyandu lansia and puskesmas, clinics and checkup labs (MCU), family WhatsApp groups and social media, the DTETI product showcase |
| **Revenue streams** *(hypotheses to test)* | Sale of the watch plus a monthly family subscription for alerts and history. B2B licences for elder-care homes and clinics. |
| **Cost structure** | Hardware (ESP32, MPU6050, MAX30102, battery, case - [BOM](docs/hardware-bom.md)), Azure hosting (IoT Hub F1 → S1 when scaled, VM about $6 a month - [cost](docs/engineering/cloud/README.md#cost-on-azure-for-students)), development and clinical validation |
| **Key metrics** | Time from fall to *Saya tangani*, false alerts per wearer per day, weekly active caregivers, families retained after 3 months |
| **Unfair advantage** | Local fit (Bahasa Indonesia, WhatsApp, 119), a model and brief the team trained and can retrain on Indonesian data, and the evidence trail behind every claim. A hypothesis until there is user data. |

## Where it is in the code

| Claim | Code | Test |
| --- | --- | --- |
| The watch sends 30-sample, 10 Hz motion windows and handles the `ack_alert` command | [`firmware/jagsi-watch/sketch.ino`](firmware/jagsi-watch/sketch.ino), [`motion_window.h`](firmware/jagsi-watch/motion_window.h) | [`firmware/test/test_motion_window.cpp`](firmware/test/test_motion_window.cpp), [`test_azure_method.cpp`](firmware/test/test_azure_method.cpp) |
| Payloads that break the contract are rejected | [`backend/app/bridge.py`](backend/app/bridge.py), [`tools/jagsi_schema.py`](tools/jagsi_schema.py) | [`tests/test_schema.py`](tests/test_schema.py), [`backend/app/tests/test_window_contract.py`](backend/app/tests/test_window_contract.py) |
| Falls are scored by a JagSi-trained model | [`backend/ml/inference.py`](backend/ml/inference.py), [`train.py`](backend/ml/train.py), [model card](backend/ml/model_card.md) | [`backend/ml/tests/test_inference.py`](backend/ml/tests/test_inference.py) |
| Alerts are pushed, survive reconnects and close everywhere on one acknowledgement | [`backend/app/realtime.py`](backend/app/realtime.py), [`frontend/lib/useEmergencyAlerts.ts`](frontend/lib/useEmergencyAlerts.ts) | [`backend/app/tests/test_realtime.py`](backend/app/tests/test_realtime.py), [`frontend/lib/__tests__/useEmergencyAlerts.test.tsx`](frontend/lib/__tests__/useEmergencyAlerts.test.tsx) |
| The SOS screen cannot be dismissed without an acknowledgement, and it offers WhatsApp and 119 | [`frontend/components/EmergencyAlertOverlay.tsx`](frontend/components/EmergencyAlertOverlay.tsx), [`frontend/lib/whatsapp.ts`](frontend/lib/whatsapp.ts) | [`EmergencyAlerts.test.tsx`](frontend/components/__tests__/EmergencyAlerts.test.tsx), [`EmergencyAlertOverlay.test.tsx`](frontend/components/__tests__/EmergencyAlertOverlay.test.tsx) |
| The brief names the wearer from the profile, and its facts come from evidence | [`backend/app/device_brief.py`](backend/app/device_brief.py), [`evidence_summary.py`](backend/app/evidence_summary.py) | [`test_device_brief.py`](backend/app/tests/test_device_brief.py), [`test_evidence_summary.py`](backend/app/tests/test_evidence_summary.py) |
| Only MCU rows the caregiver confirmed reach the brief | [`backend/app/mcu.py`](backend/app/mcu.py), [`frontend/app/mcu`](frontend/app/mcu) | [`test_mcu_quest.py`](backend/app/tests/test_mcu_quest.py), [`test_brief_input_validation.py`](backend/app/tests/test_brief_input_validation.py) |
| A pairing code shown on the watch links it to one account | [`backend/app/hosted_pairing.py`](backend/app/hosted_pairing.py) | [`test_hosted_pairing.py`](backend/app/tests/test_hosted_pairing.py) |
| The cloud mirror is idempotent and recovers its backlog | [`backend/demo/cloud.py`](backend/demo/cloud.py) | [`backend/demo/tests/test_cloud.py`](backend/demo/tests/test_cloud.py) |

## What is real

| Part | Status |
| --- | --- |
| **Wokwi watch → Azure IoT Hub → Event Grid → Azure VM** | **Live.** 108 telemetry messages and 208 motion windows in the 30 Nov session, 0 rejected; SOS acknowledged on the first attempt ([evidence](docs/evidence/azure-vm-wokwi-2026-11-30.md)). |
| **Full-screen alert, acknowledgement on every dashboard, WhatsApp and 119** | **Live** on the deployment and covered by tests. |
| **Google sign-in, caregiver profile, pairing code from the watch** | **Live** on the deployment. |
| **Daily brief (local LLM with rules fallback)** | **Live.** 4,038 checks over 300 benchmark cases passed ([results](docs/daily-brief-input-quality.md)). The model was trained on 12 synthetic evidence states and is not clinically evaluated ([training notes](docs/local-llm-daily-brief.md)). |
| **MCU report scanning** | **Prototype.** It extracted every expected row from four fictional reports. Noisy and blind reports have not been tested ([PRD](docs/mcu-scanning-onboarding-prd.md)). |
| **Fall detection accuracy** | **Not yet trustworthy.** On held-out scripted events at the stored threshold of 0.11, all 24 falls were caught, but there were 94 false alerts (precision 0.203). Raising the threshold to 0.95 still left 42 false alerts, all from lying down deliberately ([AI technical report](docs/ai-technical-report.md)). |
| **Physical watch, real sensors, real patients** | **Not started.** The [hardware BOM](docs/hardware-bom.md) and [calibration protocol](docs/fall-calibration.md) are written. |

## What you have to trust

| Concern | Today |
| --- | --- |
| **Who can see a wearer's data** | The demo runs as a single device. Backend checks that a caregiver owns a wearer are not in place yet, so use fictional data only ([deployed test D09](docs/deployed-flow-testing.md)). |
| **False alarms** | They are common (see above). A real deployment needs real MPU6050 recordings, recalibration and a confirmation step before alerting. |
| **Medical advice** | The brief shows readings and general WHO guidance with links. It does not diagnose. The reference ranges on screen are generic and have not been validated for older people. |
| **Third parties** | Supabase stores the caregiver profile and the cloud history. WhatsApp only receives what the caregiver sends, from their own phone. The brief model runs on JagSi's backend, so no health data goes to an outside AI provider. |

## What comes next

- Record real falls and daily activities on a physical ESP32 + MPU6050 and retrain the fall model on them ([recording protocol](docs/recording-protocol.md)).
- Ask the wearer "are you okay?" on the watch for a few seconds before alerting, to cut false alarms without hiding real falls.
- Backend checks that a caregiver owns a wearer, plus multiple caregivers per wearer, before any real data.
- Have clinicians review the Indonesian briefs.

## Run it locally

You need Python 3.12 and Node.js 20. Neither Azure nor a physical watch is needed.

```bash
# 1. Backend with simulated vitals and the presenter console on 127.0.0.1:8013
cd backend
pip install -r requirements-dev.txt
JAGSI_LOCAL_VITALS=stable JAGSI_DEMO_CONSOLE=1 JAGSI_DB_PATH=./jagsi-local.db \
  uvicorn app.main:app --host 127.0.0.1 --port 8013

# 2. Dashboard on http://127.0.0.1:3000
cd frontend
cp .env.local.example .env.local      # set NEXT_PUBLIC_JAGSI_API=http://127.0.0.1:8013
npm ci && npm run dev
```

Open http://127.0.0.1:8013/demo-console to switch the vitals to *Kritis*, pause the watch, or simulate a fall or SOS. Press **Aktifkan alarm darurat** on the dashboard once, because browsers only allow sound after a click.

To use the Wokwi watch over MQTT, follow [`firmware/README.md`](firmware/README.md) and [`backend/README.md`](backend/README.md). For Azure IoT Hub, see [`docs/azure-setup.md`](docs/azure-setup.md) and [`docs/deploy-azure-vm-wokwi.md`](docs/deploy-azure-vm-wokwi.md).

Checks (the same ones CI runs on every pull request):

```bash
cd backend && python -m pytest -q
cd frontend && npm run lint && npx tsc --noEmit && npm test
bash firmware/test/check_sketch.sh
```

## Repository layout

| Path | What |
| --- | --- |
| [`firmware/jagsi-watch/`](firmware/jagsi-watch) | ESP32 sketch, Wokwi diagram, Azure IoT transport |
| [`backend/app/`](backend/app) | FastAPI: MQTT / Event Grid bridge, SQLite store, alerts WebSocket, daily brief, MCU scan, pairing |
| [`backend/ml/`](backend/ml) | Fall model training, inference, threshold tuning, brief benchmarks |
| [`backend/demo/`](backend/demo) | Supabase mirror worker and vital-trend model |
| [`frontend/`](frontend) | Next.js caregiver app in Bahasa Indonesia: Beranda, Riwayat, Darurat, Profil, MCU, Setup |
| [`infra/azure/`](infra/azure) | IoT Hub, device certificate, Event Grid and VM scripts |
| [`tools/`](tools) | Fake device, MQTT monitor, payload schema |
| [`tests/`](tests) | Firmware contract and pipeline tests |
| [`docs/engineering/`](docs/engineering) | The four detailed engineering READMEs |
| [`docs/`](docs) | Project portal, contracts, deployment guides, validation evidence |

## Docs

- Engineering: [AI](docs/engineering/ai/README.md) · [Cloud and networking](docs/engineering/cloud/README.md) · [Software](docs/engineering/software/README.md) · [Embedded hardware](docs/engineering/embedded/README.md)
- [Project portal](https://akhnafyooga.github.io/JagSi/) · [docs/index.md](docs/index.md)
- [MQTT contract](docs/mqtt-contract.md) · [Cloud inference](docs/cloud-inference.md) · [AI technical report](docs/ai-technical-report.md)
- [Deployed acceptance test](docs/deployed-flow-testing.md) · [Finalization week](docs/finalization-week.md)
- Weekly validation: [week 6](docs/week6-validation.md), [week 7](docs/week7-validation.md), [week 8](docs/week8-validation.md)

Built with Agile Scrum in two-week sprints.
