# SSWH Monitor

A read-only monitoring UI for the Smart Sustainable Water Harvesting prototype.
The app supports an illustrative local simulator and Firebase Realtime
Database/Auth.

## Run locally

Requirements: Node.js 20.19+ or 22.12+ and npm.

```sh
npm install
cp .env.example .env
npm run dev
```

`VITE_DATA_SOURCE` defaults to `mock`. In mock mode the development-only
**Simulator controls** can trigger sensor errors, safe state, offline state,
and actuator changes. In Firebase mode, configure the `VITE_FIREBASE_*` values
in `.env`, set `VITE_DATA_SOURCE=firebase`, and restart Vite. Firebase
Authentication must have Email/Password enabled. The signed-in user's role is
read from `users/{uid}/role`; only `admin` can open `/control`.

The Firebase adapter reads `devices/{deviceId}/latest`, `meta`, `history`,
`commands`, and `commandAck`. Missing latest data shows a waiting state,
missing history shows an empty state, missing commands use safe defaults (AUTO
with all outputs off), and missing acknowledgements are shown as not yet
reported. Admin actions write only to `commands`.
Commands are sent only when Realtime Database is connected and the latest
device sample is fresh. Firebase's client SDK may retain a write if its
connection drops after the preflight check, so test command writes only in a
non-production project with hardware safely isolated.

Firebase Web app config is intended to be used by browser clients; never add a
service-account key or Admin SDK credential to `.env` or frontend code.

## Project checks

```sh
npm run lint
npm run test
npm run build
npm run format:check
```

## UI structure

- **Dashboard**: current water quality, level, environment, flow, actuators, and
  device health.
- **Refresh**: re-subscribes to the latest reading without resetting simulator
  states.
- Each reading has a distinct metric tint. The pH tint identifies acidic
  (below 7), neutral (7), or alkaline (above 7) readings; the separate quality
  badge continues to show the configured threshold assessment.
- **History**: 1 h, 6 h, and 24 h charts with CSV export.
- **Device**: read-only metadata and the display thresholds in use.
- **Control**: admin-only mock controls for operating mode, pumps, valves,
  sensor settings, flow resets, STOP ALL, and simulated faults in mock mode;
  sends commands to the configured device in Firebase mode.
- **Sign in**: Firebase Email/Password authentication in Firebase mode; mock
  mode keeps the development role selector.

See [docs/DATA_CONTRACT.md](./docs/DATA_CONTRACT.md) for the telemetry contract.
