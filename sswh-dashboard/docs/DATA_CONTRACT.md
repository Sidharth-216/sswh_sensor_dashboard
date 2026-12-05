# SSWH telemetry data contract

The Firebase Realtime Database is the source of truth in Firebase mode. Mock
mode implements the same contract with illustrative local data.

All data is under `devices/{deviceId}`. The default device ID is `sswh-001`.

| Path               | Purpose                                                          | Write cadence                     |
| ------------------ | ---------------------------------------------------------------- | --------------------------------- |
| `latest`           | Current device readings; dashboard subscription target           | Every 5 seconds                   |
| `history/{pushId}` | Historical sample                                                | Every 60 seconds; indexed on `ts` |
| `meta`             | Device name, location, firmware, tank height, and schema version | Device metadata                   |
| `events/{pushId}`  | Reserved for later                                               | Not used by this UI               |
| `commands`         | Desired mode, output and sensor settings from an admin           | One atomic command update         |
| `commandAck`       | Last command result reported by the ESP32                        | ESP32 only                        |

## `latest` fields

| Field                        | Type               | Unit / values                                    | Meaning                                                 |
| ---------------------------- | ------------------ | ------------------------------------------------ | ------------------------------------------------------- |
| `schemaVersion`              | number             | —                                                | Contract version; currently `1`                         |
| `ts`                         | number             | epoch milliseconds (UTC)                         | NTP sample time                                         |
| `ph`                         | number             | pH                                               | Calibrated pH, GPIO32                                   |
| `tds`                        | number             | mg/L (ppm)                                       | Calibrated TDS, GPIO35                                  |
| `turbidity`                  | number             | NTU                                              | Calibrated turbidity, GPIO34                            |
| `rawPh`                      | number             | ADC 0–4095                                       | Raw pH ADC count                                        |
| `rawTds`                     | number             | ADC 0–4095                                       | Raw TDS ADC count                                       |
| `rawTurb`                    | number             | ADC 0–4095                                       | Raw turbidity ADC count                                 |
| `distanceCm`                 | number             | cm                                               | Sensor-to-water distance                                |
| `levelCm`                    | number             | cm                                               | Water depth                                             |
| `levelPct`                   | number             | % (0–100)                                        | Water level as a percentage of tank height              |
| `waterTempC`                 | number             | °C                                               | DS18B20 water temperature, GPIO5                        |
| `airTempC`                   | number             | °C                                               | DHT22 air temperature, GPIO4                            |
| `humidity`                   | number             | %RH                                              | DHT22 humidity, GPIO4                                   |
| `flow1Lpm`                   | number             | L/min                                            | Flow 1, inlet, GPIO27                                   |
| `flow2Lpm`                   | number             | L/min                                            | Flow 2, used water, GPIO39                              |
| `flow3Lpm`                   | number             | L/min                                            | Flow 3, reuse output, GPIO36                            |
| `flow1TotalL`                | number             | L                                                | Flow 1 total since boot                                 |
| `flow2TotalL`                | number             | L                                                | Flow 2 total since boot                                 |
| `flow3TotalL`                | number             | L                                                | Flow 3 total since boot                                 |
| `pump1`, `pump2`, `pump3`    | boolean            | `true` = running                                 | Relay 1–3 states                                        |
| `valve1`, `valve2`, `valve3` | boolean            | `true` = open                                    | Relay 4–6 states                                        |
| `mode`                       | string             | `AUTO` or `MANUAL`                               | Operating mode                                          |
| `safeState`                  | boolean            | `true` = safe state                              | Firmware forced loads off after a critical sensor fault |
| `faultCode`                  | string (optional)  | Known values listed below                        | Current latched firmware fault; missing means `NONE`    |
| `ok`                         | object of booleans | `ph`, `tds`, `turb`, `level`, `waterTemp`, `dht` | `false` means that sensor reading is invalid            |
| `rssi`                       | number             | dBm                                              | Wi-Fi signal strength                                   |
| `uptimeS`                    | number             | seconds                                          | Time since boot                                         |

## History and metadata fields

Each `history/{pushId}` sample contains `ts`, `ph`, `tds`, `turbidity`,
`levelPct`, `waterTempC`, `airTempC`, `humidity`, `flow1Lpm`, `flow2Lpm`, and
`flow3Lpm`.

`meta` contains `name` (string), `location` (string), `fwVersion` (string),
`tankHeightCm` (number), and `schemaVersion` (number).

## UI interpretation

- Realtime Database does not store `null`. Invalid sensor values are written as
  `0` with `ok.<sensor> = false`. When the flag is false, the UI shows
  **Sensor error** and does not display that numeric value.
- The UI tolerates missing fields and ignores extra fields.
- Missing `latest` is a normal waiting state until the device's first reading.
- Missing `history` is an empty result, not a read error.
- Missing `commands` uses `AUTO`, all pumps/valves off, sequence `0`, sensors
  enabled, and zeroed counters as the initial desired state.
- Missing `commandAck` means no acknowledgement has been reported yet.
- The device is online while estimated server time
  (`Date.now() + serverTimeOffset`) minus `latest.ts` is less than 20,000 ms.
- `safeState = true` is shown as a prominent warning.
- Quality thresholds only determine display badges. They are indicative values
  from IS 10500:2012 and must be confirmed against SSWH requirements.
  Demonstration water is not certified drinking water.

  `faultCode` values: `NONE`, `LEVEL_SENSOR`, `NO_FLOW_P1`, `NO_FLOW_P2`,
  `NO_FLOW_P3`, `MAX_RUN_P1`, `MAX_RUN_P2`, `MAX_RUN_P3`, and `TIME_INVALID`.
  Unknown fault strings are displayed without causing a parsing failure.

  ## Admin commands

  Admin commands live at `devices/{deviceId}/commands`; this is the only
  database path that the web app may write. Missing command and acknowledgement
  nodes are represented by the initial state documented above; the web app
  does not create them simply by subscribing.

  | Field                                    | Type               | Values                                           | Meaning                                                          |
  | ---------------------------------------- | ------------------ | ------------------------------------------------ | ---------------------------------------------------------------- |
  | `mode`                                   | string             | `AUTO` or `MANUAL`                               | Requested operating mode                                         |
  | `pump1`, `pump2`, `pump3`                | boolean            | `true` = run                                     | Desired pump state; honored only in `MANUAL`                     |
  | `valve1`, `valve2`, `valve3`             | boolean            | `true` = open                                    | Desired valve state; honored only in `MANUAL`                    |
  | `sensorsEnabled`                         | object of booleans | `ph`, `tds`, `turb`, `level`, `waterTemp`, `dht` | `false` asks firmware to ignore the sensor and report `ok:false` |
  | `resetFlow1`, `resetFlow2`, `resetFlow3` | number             | Counter                                          | Increase by one to reset the matching total                      |
  | `ackFault`                               | number             | Counter                                          | Increase by one to acknowledge a latched fault                   |
  | `seq`                                    | number             | Counter                                          | Incremented for every command update                             |
  | `ts`                                     | number             | Server timestamp                                 | Time of the command update                                       |
  | `updatedBy`                              | string             | Firebase UID                                     | Admin who issued the command                                     |

  Each command is a single atomic update. The Firebase adapter must add
  `seq: increment(1)`, `ts: serverTimestamp()`, and `updatedBy` in the shared
  `sendCommand(patch)` function. The adapter checks Firebase connectivity and
  the freshness of `latest` immediately before writing, and rejects commands
  when either check fails. The Realtime Database web SDK can retain a write if
  connectivity drops after that preflight check; use a test project and keep
  hardware safely isolated while validating commands.

  The ESP32 writes `devices/{deviceId}/commandAck` only:

  | Field    | Type   | Values                           | Meaning                                                                                                                                      |
  | -------- | ------ | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
  | `seq`    | number | —                                | Last processed command sequence                                                                                                              |
  | `ts`     | number | Epoch milliseconds (UTC)         | Processing time                                                                                                                              |
  | `result` | string | `applied`, `partial`, `rejected` | Processing result                                                                                                                            |
  | `reason` | string | Comma-separated reason codes     | `OK`, `AUTO_MODE`, `SAFE_STATE`, `INTERLOCK`, `LOW_LEVEL`, `STALE`, `COOLDOWN`, `BAD_VALUE`, `BOOT_RESET`, `MAX_RUN`, `FAULT`, or `NET_LOSS` |

  The ESP32 may rewrite the acknowledgement with the same sequence and
  `result: rejected` when it overrides a command, including after boot reset,
  maximum run time, fault, or network loss.

- The website does not write to `latest`, `history`, `meta`, or `events`.
  In Firebase mode the admin control UI writes only to `commands`. Mock mode
  uses a local simulator and never contacts Firebase or hardware.
