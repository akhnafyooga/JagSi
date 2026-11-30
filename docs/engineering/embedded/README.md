# JagSi · Embedded hardware engineering

[← Back to the main README](../../../README.md) · Module 1 criterion: **Product implements computer networking (20%)**, device side · Owner: **Akmal**, Embedded Hardware Engineer & Integration, QA

The JagSi watch is an ESP32 running Arduino C++. It reads motion at 10 Hz, body temperature every second and heart rate and SpO₂ continuously. It publishes telemetry every 2 s and a 3 s motion window every second, raises SOS and fall alerts, and re-sends each alert until a caregiver acknowledges it. The firmware runs in [Wokwi](https://wokwi.com/projects/481394034315887617) today, and the same sketch is written for the physical build.

> **What is simulated.** Wokwi has no MAX30102 part, so heart rate and SpO₂ come from two potentiometers, and the battery level from a third. The MPU6050 and DS18B20 are real Wokwi parts. Every message carries `"sim": true`, and the app shows a `SIM` badge ([hardware BOM §2](../../hardware-bom.md)).

## Circuit

| # | Part | Measures | ESP32 pin | Bus | Rate | Wokwi | Physical build |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | MPU6050 | Accelerometer (g) and gyroscope (deg/s) | SDA 21, SCL 22 | I²C, 3V3 | 10 Hz | Real part | Same (GY-521) |
| 2 | DS18B20 | Body temperature (°C) | GPIO 4 | OneWire, 4.7 kΩ pull-up | 1 Hz | Real part | Waterproof probe |
| 3 | MAX30102 | Heart rate, SpO₂ | SDA 21, SCL 22 | I²C | 10 Hz planned | Potentiometers on GPIO 34 (40–180 bpm) and 35 (80–100 %) | Must be bought |
| 4 | Push button | Manual SOS | GPIO 18 → GND | `INPUT_PULLUP`, 50 ms debounce | polled | Real part | Tactile switch |
| 5 | LED + 220 Ω | Alert not yet acknowledged | GPIO 26 | digital out | blinks every 250 ms | Real part | LED or vibration motor |
| 6 | Battery monitor | Battery % | GPIO 32 | ADC1_CH4, 12-bit | each sample | Potentiometer | Resistor divider on a LiPo |

**Why GPIO 34, 35 and 32.** They are ADC1 channels. ADC2 cannot be read while Wi-Fi is on, and the watch keeps Wi-Fi up all the time. Circuit file: [`diagram.json`](../../../firmware/jagsi-watch/diagram.json).

**Sensor settings.** Accelerometer ±8 g, so hard-floor impacts are not clipped. Gyroscope ±500 deg/s. Low-pass filter 21 Hz, above the 10 Hz sample rate ([BOM §3–4](../../hardware-bom.md)).

## Firmware design

Source: [`firmware/jagsi-watch/sketch.ino`](../../../firmware/jagsi-watch/sketch.ino), version 0.2.1.

| Task | Interval | How |
| --- | --- | --- |
| IMU sample | 100 ms (10 Hz) | Drift-free scheduler on a 100 ms grid. A stall longer than 150 ms counts as missed samples. |
| Motion window | every 1 s, 3 s long (30 samples, overlapping by 2 s) | Ring buffer with per-sample gap tracking ([`motion_window.h`](../../../firmware/jagsi-watch/motion_window.h)). A window with a gap is marked `dropped > 0`, and the backend skips it. |
| Temperature | 1 s | DS18B20 read by cached address with asynchronous conversion, so the 100 ms loop never blocks |
| Telemetry | 2 s, adjustable from 1 to 60 s with `set_interval` | JSON with `seq`, `ts`, `uptime_ms`, vitals, last accel and gyro, peak g, battery, `sim` |
| SOS button | every loop | Debounced. Publishes an `event` with `alert_type: manual_sos` and the latest vitals. |
| Fall rule | every IMU sample | \|a\| ≥ 2.5 g with a 10 s cooldown. Fires in under 100 ms and works without the cloud. |
| Alert re-send | every 5 s, up to 5 times | Same `event_id` every time, until the backend sends `ack_alert`. The LED blinks while the alert waits. |
| Health log | every 10 s | `[HEALTH]` line with loop time, windows sent, gapped windows, missed samples and the largest payload |
| Pairing code | on connect, 10-minute lifetime | 6 characters, printed as `[PAIR] Kode pemasangan: XXXXXX` and sent in `status` |

**Payload size budget.** A motion window uses arrays (`[ax, ay, az, gx, gy, gz]`) instead of named keys, so it stays near 1.2 kB. The measured worst case of 1,394 bytes fits the 1,600-byte JSON buffer and the 2,048-byte MQTT buffer. Oversized JSON is never truncated: it is not sent, and a line is printed ([firmware notes](../../../firmware/jagsi-watch/README.md)).

**Demo scenarios.** Serial Monitor commands `scenario stable / rising_hr / falling_spo2 / rising_temperature / off`, `status`, `sos` and `pair` let a presenter drive the vitals and trigger events without touching the potentiometers.

## Networking on the device

| Concern | Implementation |
| --- | --- |
| Wi-Fi | `Wokwi-GUEST` on channel 6 in the simulator. Retry every 10 s. |
| Time | Waits for NTP before TLS, because certificate validation needs the real time. If time is not synced, `ts` is `null` and the backend uses the receive time. |
| Transport A: Azure IoT Hub | MQTT over TLS on port 8883. The watch checks Azure's root certificates ([`azure_roots.h`](../../../firmware/jagsi-watch/azure_roots.h)) and authenticates with an X.509 client certificate from `azure_config.h`, which is git-ignored. Client ID = device ID. Publishes to `devices/{id}/messages/events/$.ct=application%2Fjson&$.ce=utf-8&type=<kind>`. |
| Commands over IoT Hub | Subscribes to `$iothub/methods/POST/#` and answers `$iothub/methods/res/{200\|400\|404}/?$rid=…` ([`azure_method.h`](../../../firmware/jagsi-watch/azure_method.h)) |
| Transport B: plain MQTT | `broker.hivemq.com:1883` with dummy data only, topic tree `jagsi/abal/demo-wflx1f/v1/{id}/…`, retained `status` and a Last Will that says `offline` |
| Commands | `ping`, `set_interval`, `set_motion` (stops the motion stream to save the IoT Hub quota), `ack_alert` |
| Offline | Events raised while offline are kept and sent after reconnecting. MQTT retries every 5 s. |

The full message contract (topics, fields, units and QoS) is in [`docs/mqtt-contract.md`](../../mqtt-contract.md). For the cloud side of the same links, see the [cloud and networking README](../cloud/README.md).

## Tests

| Test | What it checks |
| --- | --- |
| [`firmware/test/test_motion_window.cpp`](../../../firmware/test/test_motion_window.cpp) | Ring buffer order, gap tracking and window boundaries (90 checks, on the host) |
| [`firmware/test/test_azure_method.cpp`](../../../firmware/test/test_azure_method.cpp) | Parsing of IoT Hub direct-method topics and request IDs |
| [`firmware/test/check_sketch.sh`](../../../firmware/test/check_sketch.sh) | Type-checks `sketch.ino` with host stubs for both transports |
| [`tests/test_schema.py`](../../../tests/test_schema.py), [`tests/test_pipeline.py`](../../../tests/test_pipeline.py) | Firmware payloads against the contract, and the MQTT pipeline end to end |
| [`tools/fake_device.py`](../../../tools/fake_device.py), [`tools/mqtt_monitor.py`](../../../tools/mqtt_monitor.py) | A fake watch for testing without Wokwi, and a monitor that checks every message and can auto-acknowledge |

CI runs the firmware job on every pull request.

## Run it in Wokwi

1. Open a [new ESP32 project](https://wokwi.com/projects/new/esp32) and sign in.
2. Copy `sketch.ino` and `diagram.json` from [`firmware/jagsi-watch/`](../../../firmware/jagsi-watch), and add `motion_window.h` (plus `azure_roots.h`, `azure_method.h` and your private `azure_config.h` for IoT Hub).
3. Add the libraries from [`libraries.txt`](../../../firmware/jagsi-watch/libraries.txt): PubSubClient, ArduinoJson, Adafruit MPU6050, Adafruit Unified Sensor, OneWire, DallasTemperature.
4. Press Run. Expect `[SENSOR] MPU6050 OK`, `[WIFI] connected`, `[MQTT] connected`, then telemetry every 2 s.
5. Press **SOS**, or set the MPU6050's acceleration X and Y to 2 g to simulate a fall.

Keep any Wokwi project that contains `azure_config.h` private, because that file holds the device's private key. Run only one copy at a time, because two copies publish as the same device.

## Physical prototype: still open

| Item | Status |
| --- | --- |
| Procurement list (ESP32, GY-521, MAX30102, DS18B20 probe, LiPo 500 mAh + TP4056, strap and printed case) | Written ([BOM §6](../../hardware-bom.md)) |
| MAX30102 driver replacing the potentiometers | Not started |
| Real fall and daily-activity recordings for retraining | Protocol written ([recording protocol](../../recording-protocol.md), [calibration](../../fall-calibration.md)) |
| Battery life and casing | Not started |
