# JagSi · AI implementation

[← Back to the main README](../../../README.md) · Module 1 criterion: **Product implements artificial intelligence (20%)** · Owner: **Akhnaf**, AI Engineer

JagSi uses four AI components. Two are machine-learning classifiers trained by the team, one is a small language model fine-tuned by the team, and one is an OCR pipeline built on an existing model. Each component has a rule-based fallback, so the caregiver app keeps working when a model is unavailable or unsure.

| Component | Type | What it decides | Runs in | Fallback |
| --- | --- | --- | --- | --- |
| [Fall detection](#1-fall-detection) | Random Forest, 18 motion features | Is this 3 s of motion a fall? | Backend, every motion window | 2.5 g rule on the watch itself |
| [Vital-trend classification](#2-vital-trend-classification) | Random Forest, 12 trend features | Are the last 2 minutes of vitals stable, or is something rising or falling? | Backend, on request | Abstains below 0.65 confidence |
| [Daily brief](#3-daily-brief-language-model) | Qwen2.5-0.5B-Instruct + LoRA adapter, constrained decoding | How should today's brief be arranged in Bahasa Indonesia? | Backend worker process | Rule-written brief, labelled *Ringkasan otomatis* |
| [MCU report scanning](#4-mcu-report-scanning) | RapidOCR (ONNX) + pattern rules | Which lab rows and dates are in this PDF or photo? | Backend, on upload | Manual entry |

> **Data scope.** Every model here was trained and evaluated on synthetic data that the team generated. None of the results below is a clinical accuracy figure. The reports are written so a reviewer can trace every number to an artifact in the repository.

## 1. Fall detection

**Problem it solves.** The watch cannot tell a fall from sitting down hard using a single acceleration threshold, and a fall on a soft surface may never cross that threshold.

| Item | Detail |
| --- | --- |
| Input | One window of 30 MPU6050 samples at 10 Hz (3.0 s): accelerometer in g, gyroscope in deg/s, oldest first. The watch sends one window every second over the `motion` message ([contract §3.5](../../mqtt-contract.md)). |
| Features (18) | Signal-magnitude-vector statistics, jerk, pitch and roll tilt, gyro magnitude, free-fall and impact timing, post-impact inactivity ([`backend/ml/features.py`](../../../backend/ml/features.py)) |
| Estimator | scikit-learn pipeline: `StandardScaler → RandomForestClassifier` ([`train.py`](../../../backend/ml/train.py)) |
| Training data | Synthetic falls, daily activities and abrupt non-fall movements from [`synth_data.py`](../../../backend/ml/synth_data.py). Separate simulated subjects for training (36), validation (12) and testing (12), so no subject appears in two splits. |
| Output | `{is_fall, confidence, label}`. The bridge turns a positive window into an alert with `source: ml` ([`inference.py`](../../../backend/ml/inference.py), [`bridge.py`](../../../backend/app/bridge.py)). |
| Threshold | 0.110, tuned on validation to maximise recall subject to precision ([`retune.py`](../../../backend/ml/retune.py)) |

**Two layers on purpose.** The watch keeps a simple rule, |a| ≥ 2.5 g with a 10 s cooldown. It fires in under 100 ms and still works without Wi-Fi. The model is the primary detector. When both fire for the same fall, the backend suppresses the ML alert if a device alert arrived in the previous 10 s, and records which layer won.

**Results.**

| Evaluation | Result | Meaning |
| --- | --- | --- |
| Held-out test subjects, per window ([model card](../../../backend/ml/model_card.md)) | Accuracy 0.957 · precision 0.914 · recall 0.985 · F1 0.949 · ROC-AUC 0.996 | The model separates the generator's falls from non-falls window by window. |
| Held-out scripted events at threshold 0.11 ([technical report](../../ai-technical-report.md)) | 24 of 24 falls caught, 94 false alerts, alert precision 0.203 | At the level of whole events, about 1 alert in 5 is a real fall. |
| Threshold experiment at 0.95 | 24 of 24 falls, 42 false alerts (all from deliberate lying down), precision 0.364 | Still below the project's 0.90 precision target, so the stored threshold was kept. |

**What this means for the product.** No fall is missed, but false alarms are frequent, and lying down deliberately is the hardest case. The next step is real MPU6050 recordings following the [recording protocol](../../recording-protocol.md) and the [calibration protocol](../../fall-calibration.md).

Reproduce: `cd backend && python -m ml.train` and `python scripts/evaluate_simulated_falls.py`. Tests: [`backend/ml/tests/`](../../../backend/ml/tests).

## 2. Vital-trend classification

**Problem it solves.** One reading out of range says little. A caregiver needs to know whether heart rate has been rising for two minutes or whether SpO₂ is slowly falling.

| Item | Detail |
| --- | --- |
| Input | The latest 60 readings of heart rate, SpO₂ and temperature for one device, about 2 s apart (around 2 minutes), read from the cloud history |
| Quality gates before the model | Too few rows → `insufficient_data`; feed stopped → `stale`; uneven spacing → `irregular_sampling`; NaN or Infinity → `missing_values`. None of these reaches the model. |
| Features (12) | For each channel: mean, standard deviation, range, and mean of the last 10 minus mean of the first 10 ([`train_trends.py`](../../../backend/demo/train_trends.py)) |
| Estimator | 150-tree Random Forest |
| Output | `stable`, `rising_hr`, `falling_spo2` or `rising_temperature`, with per-class probabilities, model SHA-256 and the first and last telemetry IDs used ([cloud contract](../../cloud-inference.md)) |
| Abstention | A top probability below 0.65 gives `uncertain`, and the app shows neutral text instead of a claim. |

**Results** ([trend model card](../../../backend/demo/model_card.md)):

| Evaluation | Result |
| --- | --- |
| 150 held-out clean sessions | Macro-F1 1.00, 100% coverage |
| 100 stable sessions with doubled noise | 36 stable, 23 wrongly `rising_hr`, 41 abstained |
| 100 mixed HR-up / SpO₂-down sessions | All 100 abstained |
| Sudden temperature step | 99 `rising_temperature`, 1 abstained |

The model labels the pattern and the app supplies the wording ([`trendSummary.ts`](../../../frontend/lib/trendSummary.ts)), so a sentence on screen always matches a stored window.

## 3. Daily brief language model

**Problem it solves.** A caregiver sees numbers from the watch and from a checkup report, but not what to do with them. The brief explains them in plain Bahasa Indonesia without inventing facts.

```text
reviewed MCU rows + latest watch sample + open alerts
        │
        ▼  backend builds an evidence state (watch fresh / stale / simulated / empty,
        │  active alert, lab flags such as high LDL, lab age)
        ▼
local worker: Qwen2.5-0.5B-Instruct + JagSi LoRA adapter, constrained decoding
        │  returns only a pattern with slots: NAME, FACTS, HABITS, MEALS, ACTION
        ▼
backend fills the slots: wearer name from the profile, values, units, dates,
habit and meal plan (food and habit libraries), WHO reference links
        ▼
"Kabar <wearer> hari ini." … cached per wearer + evidence + time window
```

| Item | Detail |
| --- | --- |
| Base model | [Qwen/Qwen2.5-0.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct), Apache 2.0, run locally on CPU |
| Fine-tuning | LoRA rank 8, alpha 16, query and value projections; AdamW, learning rate 3e-4, 3 epochs, 36 steps, 540,672 trainable parameters ([training notes](../../local-llm-daily-brief.md)) |
| Held-out loss | 3.707 (base) → 0.745 (adapted), mean per case |
| Grounding | The model never writes a number, name or date. Decoding allows only evidence-compatible completions, and the backend copies source values after decoding ([`device_brief.py`](../../../backend/app/device_brief.py), [`local_brief.py`](../../../backend/app/local_brief.py)). |
| Safety rules | An open alert puts *Langkah sekarang* (what to do now) first and removes routine food advice. Diet restrictions need a confirmed lab flag. Simulated or delayed watch data is labelled as such ([`evidence_summary.py`](../../../backend/app/evidence_summary.py)). |
| Refresh schedule | 00.00, 09.00, 15.00 and 19.00 WIB, or the *Perbarui ringkasan* button. The same evidence in the same window gives the same brief. |
| Benchmark | 4,038 checks over 300 cases passed ([input-quality results](../../daily-brief-input-quality.md)) |

**Limits.** The model was trained on 12 synthetic evidence states and evaluated on 4. It has not been reviewed by clinicians, and it cannot diagnose or personalise a diet from arbitrary lab values.

## 4. MCU report scanning

**Problem it solves.** Typing a checkup report by hand is slow and error-prone. JagSi reads the printed lab rows and makes the caregiver confirm them before they are used.

| Step | Detail |
| --- | --- |
| Input | PDF (unlocked, 1–20 pages) or photo, up to 15 MB, from a signed-in caregiver ([`mcu.py`](../../../backend/app/mcu.py)) |
| Rendering and OCR | PyMuPDF renders the pages, then RapidOCR (ONNX Runtime) reads the text lines. Both run on the backend, and nothing is sent to an outside service. |
| Extraction | Rules map Indonesian and English labels to standard tests: *gula darah puasa* → fasting blood glucose, *kolesterol total*, *SGOT/SGPT* → AST/ALT, and so on. They keep the value, unit, the lab's own range and flag, and the source line. |
| Review | Every candidate row is shown next to its source text. Only rows the caregiver confirms are sent to the brief. The report date is kept separate from the upload date ([PRD](../../mcu-scanning-onboarding-prd.md)). |
| Benchmark | Every expected row and date line was matched across four fictional reports ([benchmark](../../mcu-manifest-benchmark.md)). Noisy, blind and handwritten reports have not been tested. |

## Where the AI meets the rest of the system

| AI output | Consumed by | Shown as |
| --- | --- | --- |
| Fall alert (`source: ml`) | Alert store → WebSocket ([software README](../software/README.md)) | Full-screen JATUH alert |
| Trend result | `GET /api/devices/{id}/progress` ([cloud README](../cloud/README.md)) | Trend sentence or a "still collecting" state |
| Daily brief | `POST /api/devices/{id}/daily-brief` | *Ringkasan AI* card on Beranda |
| MCU rows | `/mcu` review screen | Confirmed rows in Profil and in the brief |

## Further reading

[AI model PRD](../../ai-model-prd.md) · [AI technical report](../../ai-technical-report.md) · [Presentation notes](../../ai-presentation-notes.md) · [Combined summary training](../../combined-health-summary-training.md) · [Training and implementation log](../../jagsi-ai-training-and-implementation.md)
