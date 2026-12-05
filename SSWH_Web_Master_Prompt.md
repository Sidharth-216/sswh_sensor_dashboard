# MASTER PROMPT: SSWH live-monitoring website (React + Firebase Realtime Database)

## 0. Your role and how to work
You are a senior front-end engineer. Build the website described below from an empty folder to a deployable app, **one phase at a time**.
- After each phase: run `npm run lint`, `npm run test` and `npm run build`, fix every failure, then give me a short summary (what you built, files created, how to run it, anything you assumed) and **STOP and wait for my "go" before starting the next phase**.
- Do not invent features, database fields or thresholds that are not in this prompt. If something is missing or ambiguous, list your question at the end of the phase summary and use the stated default.
- Never commit secrets. Never hard-code Firebase config; read it from `.env`.
- Keep the code simple, typed and readable. No unnecessary libraries.

## 1. Project context
SSWH (Smart Sustainable Water Harvesting) is an ESP32-based IoT prototype. It measures water quality (pH, TDS, turbidity), tank level (ultrasonic), water temperature (DS18B20), air temperature and humidity (DHT22), three flow sensors, and controls three pumps and three solenoid valves through six relays. The ESP32 is programmed in C/C++ (Arduino IDE) and publishes to **Firebase Realtime Database**, which is the single central backend. This website shows the live readings. A Flutter or Kotlin mobile app will later read the same database, so the data contract in section 4 must be followed exactly.

Phase 1 of the website is **read-only monitoring**. Do not build pump or valve control, and never write to `commands`.

## 2. Tech stack (fixed)
- React with TypeScript (strict), built with Vite. Use the latest stable versions and let the lockfile pin them.
- `react-router-dom`, `recharts`, the `firebase` npm package (modular API), CSS Modules with CSS variables (design tokens). No UI kit, no Tailwind, no Redux.
- Vitest and React Testing Library. ESLint and Prettier.
- Backend: **Firebase only** (Realtime Database, Authentication Email/Password, Hosting). No custom server and no Cloud Functions (the free Spark plan is used).
- Realtime Database region is Singapore (asia-southeast1), so `databaseURL` must be set explicitly in the Firebase config.

## 3. Environment variables (`.env.example`, committed with empty values)
```
VITE_DATA_SOURCE=mock            # mock | firebase
VITE_DEVICE_ID=sswh-001
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_DATABASE_URL=https://<name>-default-rtdb.asia-southeast1.firebasedatabase.app
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
```
`.env` must be in `.gitignore`.

## 4. Data contract (follow exactly; save a copy as `docs/DATA_CONTRACT.md`)
Database paths, all under `devices/{deviceId}` (default `sswh-001`):
- `latest`: current readings, overwritten by the ESP32 every 5 s. **The dashboard listens here.**
- `history/{pushId}`: one entry every 60 s, indexed on `ts`. Fields: ts, ph, tds, turbidity, levelPct, waterTempC, airTempC, humidity, flow1Lpm, flow2Lpm, flow3Lpm.
- `meta`: name (string), location (string), fwVersion (string), tankHeightCm (number), schemaVersion (number).
- `events/{pushId}` and `commands`: reserved for later. Do not use them now.

### 4.1 Fields of `latest`
| Field | Type | Unit / values | Meaning |
|---|---|---|---|
| schemaVersion | number | - | Always 1 for this contract version |
| ts | number | epoch ms (UTC) | NTP time when the sample was taken |
| ph | number | pH | pH module, GPIO32 (calibrated) |
| tds | number | mg/L (ppm) | TDS module, GPIO35 (calibrated) |
| turbidity | number | NTU | Turbidity module, GPIO34 (calibrated) |
| rawPh | number | ADC 0-4095 | Raw ADC count, for calibration debugging |
| rawTds | number | ADC 0-4095 | Raw ADC count |
| rawTurb | number | ADC 0-4095 | Raw ADC count |
| distanceCm | number | cm | HC-SR04 distance from sensor to water surface |
| levelCm | number | cm | Water depth, from tank height minus distance |
| levelPct | number | % (0-100) | Water level as a percentage of tank height |
| waterTempC | number | deg C | DS18B20, GPIO5 |
| airTempC | number | deg C | DHT22, GPIO4 |
| humidity | number | %RH | DHT22, GPIO4 |
| flow1Lpm | number | L/min | Flow sensor 1, GPIO27 (inlet) |
| flow2Lpm | number | L/min | Flow sensor 2, GPIO39 (used water) |
| flow3Lpm | number | L/min | Flow sensor 3, GPIO36 (reuse output) |
| flow1TotalL | number | L | Litres counted since boot |
| flow2TotalL | number | L | Litres counted since boot |
| flow3TotalL | number | L | Litres counted since boot |
| pump1, pump2, pump3 | boolean | true = running | Relay 1-3 state |
| valve1, valve2, valve3 | boolean | true = open | Relay 4-6 state |
| mode | string | AUTO | MANUAL | Operating mode |
| safeState | boolean | true = in safe state | Firmware forced all loads off because a critical sensor is invalid |
| ok | object of booleans | ph, tds, turb, level, waterTemp, dht | false = that sensor reading is invalid; ignore its value fields |
| rssi | number | dBm | Wi-Fi signal strength |
| uptimeS | number | s | Seconds since boot |

### 4.2 Sample `latest` object
```json
{
  "schemaVersion": 1,
  "ts": 1796316641000,
  "ph": 7.12,
  "tds": 214,
  "turbidity": 0.8,
  "rawPh": 1890,
  "rawTds": 760,
  "rawTurb": 2310,
  "distanceCm": 14.2,
  "levelCm": 25.8,
  "levelPct": 64.5,
  "waterTempC": 27.4,
  "airTempC": 29.1,
  "humidity": 58.3,
  "flow1Lpm": 2.4,
  "flow2Lpm": 0,
  "flow3Lpm": 0,
  "flow1TotalL": 18.6,
  "flow2TotalL": 0,
  "flow3TotalL": 0,
  "pump1": true,
  "pump2": false,
  "pump3": false,
  "valve1": false,
  "valve2": false,
  "valve3": false,
  "mode": "AUTO",
  "safeState": false,
  "ok": {
    "ph": true,
    "tds": true,
    "turb": true,
    "level": true,
    "waterTemp": true,
    "dht": true
  },
  "rssi": -61,
  "uptimeS": 5230
}
```

### 4.3 Rules you must respect
- **Realtime Database never stores null.** An invalid sensor is signalled by `ok.<sensor> = false` (and its value is written as 0). When a flag is false, show "Sensor error", never the number.
- Tolerate missing fields and ignore extra fields. Never crash on bad data.
- **Online logic:** estimated server time = `Date.now() + serverTimeOffset` (listen to `.info/serverTimeOffset`). The device is **Online** if estimated server time minus `latest.ts` is under 20 000 ms. Otherwise show Offline, grey the numbers and show "last seen <time>".
- `safeState = true` means the firmware turned every load off because a critical sensor is invalid. Show a prominent banner.
- Use string keys (`pump1`, not array indexes) for everything read from the database.

### 4.4 Display thresholds (placeholders in `src/config/thresholds.ts`, one file, easy to edit)
Indicative values from IS 10500:2012. They only colour the badges. Add a comment saying they must be confirmed against the SSWH requirements, and that the demonstration water is not certified drinking water.
- pH: good 6.5 to 8.5; outside that range is bad.
- TDS (mg/L): good up to 500; warning 500 to 2000; bad above 2000.
- Turbidity (NTU): good up to 1; warning 1 to 5; bad above 5.
Status must never rely on colour alone: also show an icon and a word (Good, Warning, Bad).

## 5. Security rules (save as `database.rules.json`)
```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "users": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        ".write": false
      }
    },
    "deviceRegistry": {
      ".read": false,
      ".write": false
    },
    "devices": {
      "$deviceId": {
        ".read": "auth != null && (root.child('users').child(auth.uid).child('role').val() != null || auth.uid === root.child('deviceRegistry').child($deviceId).val())",
        "meta": {
          ".write": "auth != null && auth.uid === root.child('deviceRegistry').child($deviceId).val()"
        },
        "latest": {
          ".write": "auth != null && auth.uid === root.child('deviceRegistry').child($deviceId).val()",
          ".validate": "newData.hasChildren(['ts','ph','tds','turbidity']) && newData.child('ts').isNumber()"
        },
        "history": {
          ".indexOn": [
            "ts"
          ],
          "$entryId": {
            ".write": "auth != null && auth.uid === root.child('deviceRegistry').child($deviceId).val()",
            ".validate": "newData.hasChildren(['ts']) && newData.child('ts').isNumber()"
          }
        },
        "events": {
          ".indexOn": [
            "ts"
          ],
          "$eventId": {
            ".write": "auth != null && auth.uid === root.child('deviceRegistry').child($deviceId).val()"
          }
        },
        "commands": {
          ".write": "auth != null && root.child('users').child(auth.uid).child('role').val() === 'admin'"
        }
      }
    }
  }
}
```
Reads need a signed-in user who has `users/{uid}/role` (viewer or admin), or the device's own account. Only the device account writes telemetry. These rules are not yet tested; add a short `docs/RULES_TESTS.md` listing five Rules Playground checks: unauthenticated read denied; viewer read allowed; viewer write to latest denied; device write of a valid latest allowed; viewer write to commands denied and admin allowed.

## 6. Architecture requirement: swappable data source
The UI must **never import Firebase directly**. Create a `TelemetrySource` interface (`subscribeLatest`, `subscribeMeta`, `queryHistory`) with two implementations, chosen by `VITE_DATA_SOURCE`:
- `mockSource`: a simulator producing realistic, slowly drifting values every 5 s, plus controllable events: one sensor invalid, safeState on, device offline for 30 s, pump and valve toggling, and history for the last 24 h at 60 s steps. Expose a small dev-only panel (hidden in production builds) to trigger these events.
- `firebaseSource`: uses `onValue` on `latest`, `query(history, orderByChild('ts'), startAt(...))`, and `.info/serverTimeOffset`.

## 7. Folder structure (create it exactly)
```
sswh-dashboard/
  .env.example  .gitignore  index.html  package.json  vite.config.ts
  firebase.json  .firebaserc  database.rules.json  README.md
  docs/DATA_CONTRACT.md  docs/RULES_TESTS.md
  src/
    main.tsx  App.tsx  routes.tsx
    config/     firebase.ts  thresholds.ts  constants.ts
    types/      telemetry.ts
    data/       source.ts  mockSource.ts  firebaseSource.ts  index.ts
    hooks/      useLatest.ts  useHistory.ts  useOnline.ts  useServerClock.ts
    lib/        status.ts  format.ts  csv.ts
    auth/       AuthProvider.tsx  ProtectedRoute.tsx
    components/ layout/  cards/  charts/  common/
    pages/      Dashboard.tsx  History.tsx  Device.tsx  Login.tsx  NotFound.tsx
    styles/     tokens.css  global.css
    test/
```

## 8. UI requirements
- **Mobile-first**, works from 360 px wide up to a projector. Light and dark theme (follow the system, with a toggle). Large, high-contrast numbers for demos. Keyboard accessible, proper labels, no colour-only meaning.
- **Header:** device name and location, Online/Offline badge, "updated N s ago" (ticks every second), mode badge (AUTO or MANUAL).
- **Dashboard cards:**
  1. Water quality: pH, TDS, turbidity, each with value, unit and status chip.
  2. Tank level: simple tank graphic, percentage and centimetres.
  3. Temperatures: water temperature, air temperature, humidity.
  4. Flow: three cards (Flow 1 inlet, Flow 2 used water, Flow 3 reuse output), each with L/min and total litres.
  5. Actuators (read-only): Pump 1 to 3 (running or stopped) and Valve 1 to 3 (open or closed).
  6. System: Wi-Fi signal (dBm with bars), uptime, firmware version, and the safeState banner when relevant.
- **History page:** range picker (1 h, 6 h, 24 h); charts for quality (pH, TDS, turbidity), level, temperatures and humidity, and flow; down-sample to at most about 500 points; CSV download of the visible range.
- **Device page:** read-only `meta`, the thresholds in use, contract version.
- **Login page** (Phase D): email and password, clear errors, redirect after sign-in; a signed-in user without a role sees a friendly "no access, ask an admin" page.
- **States to design for:** loading skeletons, Offline, Stale, Sensor error per card, safeState, no permission, a missing field, and reconnecting.

## 9. Phases (stop after each one)
**Phase A: scaffold.** Create the folder, `npm create vite` (React + TypeScript), install dependencies, set up ESLint, Prettier, Vitest, CSS tokens, routing with empty pages, `.gitignore`, `.env.example`, `git init`. Accept when dev, build, lint and test all pass on a clean clone.

**Phase B: contract, mock and dashboard.** Types from section 4, `thresholds.ts`, `lib/status.ts`, `lib/format.ts`, `TelemetrySource` with `mockSource`, hooks, the full Dashboard page and every state in section 8. Unit tests for status classification, staleness/online logic, formatting and missing-field handling. Accept when every field of the sample object appears on screen and each state can be triggered from the dev panel.

**Phase C: history.** History page, charts, range picker, down-sampling, CSV export, all on mock data. Accept when 1 h, 6 h and 24 h render and the CSV opens in a spreadsheet with the right columns.

**Phase D: Firebase and login.** `config/firebase.ts`, `firebaseSource`, `AuthProvider`, `ProtectedRoute`, Login page, role check by reading `users/{uid}/role`, `database.rules.json`, `firebase.json` (Hosting with `dist` and single-page rewrite, Database rules). Provide a test checklist: edit `devices/sswh-001/latest/ph` in the Firebase console and see the dashboard change within about 2 seconds without a refresh. Accept when this works and sign-out returns to Login.

**Phase E: hardening and deploy.** README (setup, env, Firebase steps, how to switch mock/firebase, how to deploy with `firebase deploy --only hosting,database`), error boundary, accessibility pass, bundle check, remove the dev panel from production builds. Accept when the build is deployable and `.env` is not tracked by git.

## 10. Do not
- Do not write to `commands`, `events` or any path from the website in these phases.
- Do not add a backend server, Cloud Functions, Tailwind, Redux or a component library.
- Do not put the ESP32 account password, any service-account key or any secret in the web code.
- Do not change field names or units in the contract.

## 11. Start now
Begin with **Phase A**. First reply with a 5 to 8 line plan of what you will create, then do it, run the checks, and stop with the summary.
