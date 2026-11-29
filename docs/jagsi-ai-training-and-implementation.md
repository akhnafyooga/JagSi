# JagSi AI: training, design decisions, and implementation

This document follows the current **Ringkasan AI** implementation in the `jagsi-motion` worktree. The pipeline combines a locally adapted language model, a deterministic evidence renderer, and a rule-based planner. The latest refresh and menu changes are application changes. The checked-in work provides no evidence of a new adapter training run for those changes.

## How we got here

1. **Render the evidence first.** The initial combined summary took reviewed MCU rows and watch readings and assembled Indonesian sentences from them. This kept decimals, dates, comparators, units, and source labels traceable to the inputs.
2. **Learn the reading order.** The ranking prototype split the writing task into sentence ordering and fact rendering. A regularized logistic regression learned preferences between six sentence types from 10 hand-authored comparisons. Adding the reverse of each comparison produced 20 training rows. It recovered all five held-out preferences. A fixed ordering could also solve that experiment. [Baseline model card](combined-health-summary-training.md)
3. **Adapt a small local language model.** The next experiment used Qwen to choose an Indonesian brief pattern. The backend still owned the measured values and the rules governing which claims could appear. This kept inference local and made it possible to validate the output structure separately from the accuracy of the data. [Adapter training record](local-llm-daily-brief.md)
4. **Make the daily brief predictable.** The current implementation gives the menu a day-level seed and habits a window-level seed. It caches a brief for the same evidence and time window, and refreshes only when the page opens, a caregiver requests it, or a window changes. Reviewed rows can carry blank units when the report itself has none.

## How the brief model was trained

| Item | Recorded training run |
| --- | --- |
| Base model | `Qwen/Qwen2.5-0.5B-Instruct` |
| Method | Supervised causal language-model fine-tuning with a LoRA adapter |
| Adapter | Rank 8, alpha 16, targeting attention `q_proj` and `v_proj` |
| Optimizer | AdamW, learning rate `0.0003`, gradient norm capped at 1 |
| Run | CPU, seed 42, 3 epochs, 36 optimizer steps, 540,672 trainable parameters |
| Training/evaluation split | 12 synthetic states for training and 4 held out |
| Mean training loss | 2.811, 1.469, 0.835 across the three epochs |
| Held-out loss | 3.707 for the base to 0.745 for the adapter |

The dataset is generated in the trainer. It crosses four watch conditions (`aktual`, `simulasi`, `tertunda`, `kosong`) with two alert states and two high-LDL states. Each of the 16 combinations has one evidence-compatible target pattern. The script tokenizes the prompt and answer together, masks the prompt tokens from the loss, and updates only the adapter parameters. The saved adapter accompanies an `evaluation.json` with run settings and losses. The base checkpoint and local weights are stored outside Git.

The held-out score measures how well the model predicts the expected answer tokens under teacher forcing. The four test cases share their vocabulary and template family with the training cases. This supports a claim about learning the brief format on the synthetic task. It does not establish clinical accuracy or performance on new patients, reports, or devices. [Trainer](../backend/ml/train_local_brief.py) · [Checkpoint hashes and reproduction setup](local-llm-daily-brief.md)

## From browser to brief

1. **Reviewed MCU input.** The frontend reads the reviewed report from the current browser tab and posts its date and rows to `POST /api/devices/{device_id}/daily-brief`. A row needs a label and value. Unit is optional. Supplied units such as `ft`, `in`, and `lbs` display with the value. A row such as `Parental diabetes history YES` displays without an appended unit placeholder. [Frontend request](../frontend/lib/dailyBrief.ts) · [Endpoint and input schema](../backend/app/main.py)
2. **Watch context.** The backend looks up that device's latest heart rate, SpO₂, temperature, source, time, and alerts. The brief marks a watch sample stale at 10 seconds and treats simulation as a distinct source. Historical MCU results and current watch readings remain separate evidence. [Brief orchestration](../backend/app/device_brief.py) · [Evidence renderer](../backend/app/evidence_summary.py)
3. **Normalize and plan.** The backend normalizes reviewed results into the evidence state. The deterministic planner selects from curated Indonesian meal and habit options and applies the implemented evidence and alert rules. Day and window seeds control selection. This change involves no optimizer, additional training data, or new weights. [Evidence normalization](../backend/app/signals.py) · [Planner](../backend/app/planner.py)
4. **Select a pattern and fill it.** The API calls a separate local worker over standard input and output. The worker loads Qwen and the adapter and chooses an allowed, evidence-compatible pattern. The API fills controlled slots such as `NAME`, `FACTS`, `HABITS`, `MEALS`, and `ACTION` with server-rendered text. The response identifies the model and its source. If local inference fails, the API returns a rules summary and the UI labels it **Ringkasan otomatis**. The fallback follows the evidence renderer's own path, so its content can differ from the planned local-model brief. [Worker](../backend/app/brief_worker.py) · [Constrained decoder](../backend/app/local_brief.py) · [Frontend state](../frontend/lib/useAiSummary.ts)

## Scheduling, menu stability, and caching

| Jakarta start | Window ID suffix | Behavior at the boundary |
| --- | --- | --- |
| 00.00 WIB | `#0` | New calendar day and a new habit window |
| 09.00 WIB | `#1` | New habit window |
| 15.00 WIB | `#2` | New habit window |
| 19.00 WIB | `#3` | New habit window |

- **Browser:** The hook requests a brief on mount, on **Perbarui ringkasan**, and when the Jakarta window changes while the page stays open. It checks the clock every 30 seconds in the browser. Checking the clock does not call the API unless the window ID changes. The hook prevents overlapping requests and cancels on unmount.
- **Backend cache:** The key hashes the evidence state, normalized reviewed-row fields used by the key, lab date, and `YYYY-MM-DD#slot`. It omits live numeric readings. A cache hit returns the prior text, including the watch snapshot from that generation. The live vitals panel is still the place to view successive readings. TTL is 9 hours 5 minutes. The cache lives in backend process memory, so a restart clears it. Manual refresh requests the current brief and can hit the same cache.
- **Menu versus habits:** The menu seed uses the same evidence and the Jakarta date without the slot. With unchanged evidence, breakfast, lunch, dinner, fruit, drinks, and the associated notes stay stable across all four windows and can rotate on the next calendar day. Habit selection uses the full window seed and slot, with the corresponding time-of-day options. A change in reviewed evidence or alert/watch state can also change the seed during the day.

## Other trained models in JagSi

| Component | Training and role |
| --- | --- |
| Vital trend classifier | A Random Forest trained on 600 synthetic sessions, with 300 for training, 150 for tuning, and 150 held out. Each input is 60 chronological readings, summarized into four features per channel. It classifies stable, rising heart rate, falling SpO₂, or rising temperature, and can abstain below 0.65 confidence. The recorded held-out macro-F1 was 1.00 on single-pattern synthetic sessions. Noise and mixed patterns produced errors or abstentions. This endpoint is separate from the Qwen brief. |
| Fall classifier | A scaler and Random Forest trained on 18 features from three-second accelerometer and gyroscope windows. The recorded held-out subject F1 was 0.949 at the stored 0.110 threshold. Its output can contribute to the watch alert context; the brief itself does not classify raw motion. The source model card documents threshold and field-validation limitations. |

[Vital trend model card](../backend/demo/model_card.md) · [Fall model card](../backend/ml/model_card.md)

## Reproduction and review

Run the [recorded adapter setup and training commands](local-llm-daily-brief.md#reproduce-on-windows) from a checkout with the pinned base files and local Python environment. Keep existing weights and the recorded evaluation available for comparison. The code can select CUDA when available; the numbers above come from the documented CPU run. Start the API and frontend after installing the adapter. The worker uses local model files and does not need its own network port.

For a demo walkthrough, review a fictional MCU fixture containing both physical units and unitless values, then open Beranda. Verify the brief source badge, watch timestamps, sample provenance, repeat-request equality within one window, unchanged meal sections across windows with the same evidence, and changed habit timing when the slot changes. Check that results from a missing or failed model show the rules source. [Brief regression tests](../backend/app/tests/test_device_brief.py) · [Planner tests](../backend/app/tests/test_planner.py) · [Input quality and replay evidence](daily-brief-input-quality.md)

The implementation is a caregiver preview. Any clinical performance claim needs independent evaluation on consented, de-identified records and clinician-reviewed reference briefs. Multi-user deployment also needs verified wearer, device, caregiver, and report linkage. The current reviewed-report storage is scoped to a browser tab.
