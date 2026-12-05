import {
  get,
  increment,
  onValue,
  orderByChild,
  query,
  ref,
  serverTimestamp,
  startAt,
  endAt,
  update,
} from 'firebase/database'
import { DEVICE_ID, ONLINE_WINDOW_MS } from '../config/constants'
import { isDeviceOnline } from '../lib/status'
import type {
  CommandAck,
  CommandPatch,
  DeviceCommands,
  DeviceMeta,
  HistoryPoint,
  PartialLatestTelemetry,
} from '../types/telemetry'
import { getFirebaseServices } from './firebaseClient'
import type { DataErrorHandler, TelemetrySource, Unsubscribe } from './source'

const devicePath = `devices/${DEVICE_ID}`

const defaultCommands: DeviceCommands = {
  mode: 'AUTO',
  pump1: false,
  pump2: false,
  pump3: false,
  valve1: false,
  valve2: false,
  valve3: false,
  sensorsEnabled: {
    ph: true,
    tds: true,
    turb: true,
    level: true,
    waterTemp: true,
    dht: true,
  },
  resetFlow1: 0,
  resetFlow2: 0,
  resetFlow3: 0,
  ackFault: 0,
  seq: 0,
  ts: 0,
  updatedBy: '',
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error))
}

function reportError(error: unknown, onError?: DataErrorHandler) {
  const normalized = toError(error)
  if (onError) {
    onError(normalized)
  } else {
    console.error(normalized)
  }
}

function subscribeValue<T>(
  path: string,
  onData: (value: T) => void,
  onError?: DataErrorHandler,
  emptyValue?: T,
): Unsubscribe {
  try {
    const { db } = getFirebaseServices()
    const unsubscribe = onValue(
      ref(db, path),
      (snapshot) => {
        if (!snapshot.exists()) {
          if (emptyValue !== undefined) {
            onData(emptyValue)
            return
          }
          reportError(
            new Error(`Firebase data is missing at "${path}".`),
            onError,
          )
          return
        }
        onData(snapshot.val() as T)
      },
      (error) => reportError(error, onError),
    )
    return unsubscribe
  } catch (error) {
    reportError(error, onError)
    return () => undefined
  }
}

function isHistoryPoint(value: unknown): value is HistoryPoint {
  if (!value || typeof value !== 'object') return false
  const point = value as Record<string, unknown>
  return [
    'ts',
    'ph',
    'tds',
    'turbidity',
    'levelPct',
    'waterTempC',
    'airTempC',
    'humidity',
    'flow1Lpm',
    'flow2Lpm',
    'flow3Lpm',
  ].every((key) => typeof point[key] === 'number')
}

function buildFirebasePatch(patch: CommandPatch) {
  const updatePatch: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(patch)) {
    if (key === 'sensorsEnabled' && value) {
      for (const [sensor, enabled] of Object.entries(value)) {
        updatePatch[`sensorsEnabled/${sensor}`] = enabled
      }
    } else {
      updatePatch[key] = value
    }
  }
  return updatePatch
}

function normalizeCommands(value: unknown): DeviceCommands {
  if (!value || typeof value !== 'object') return { ...defaultCommands }
  const commandValue = value as Partial<DeviceCommands>
  return {
    ...defaultCommands,
    ...commandValue,
    mode:
      commandValue.mode === 'MANUAL' || commandValue.mode === 'AUTO'
        ? commandValue.mode
        : defaultCommands.mode,
    sensorsEnabled: {
      ...defaultCommands.sensorsEnabled,
      ...(commandValue.sensorsEnabled ?? {}),
    },
  }
}

export const firebaseSource: TelemetrySource = {
  subscribeLatest(onValue, onError) {
    return subscribeValue<PartialLatestTelemetry | null>(
      `${devicePath}/latest`,
      onValue,
      onError,
      null,
    )
  },

  subscribeMeta(onValue, onError) {
    return subscribeValue<DeviceMeta | null>(
      `${devicePath}/meta`,
      onValue,
      onError,
      null,
    )
  },

  subscribeServerTimeOffset(onValue, onError) {
    return subscribeValue<number>(
      '.info/serverTimeOffset',
      (offset) => {
        if (!Number.isFinite(offset)) {
          reportError(
            new Error('Firebase returned an invalid server time offset.'),
            onError,
          )
          return
        }
        onValue(offset)
      },
      onError,
    )
  },

  async queryHistory(startTs, endTs) {
    const { db } = getFirebaseServices()
    const historyQuery = query(
      ref(db, `${devicePath}/history`),
      orderByChild('ts'),
      startAt(startTs),
      endAt(endTs),
    )
    const snapshot = await get(historyQuery)
    const points: HistoryPoint[] = []
    snapshot.forEach((child) => {
      const value: unknown = child.val()
      if (!isHistoryPoint(value)) {
        throw new Error(
          `Firebase history entry "${child.key ?? 'unknown'}" does not match the telemetry contract.`,
        )
      }
      points.push(value)
    })
    return points
  },

  subscribeCommands(onValue, onError) {
    return subscribeValue<unknown>(
      `${devicePath}/commands`,
      (value) => onValue(normalizeCommands(value)),
      onError,
      null,
    )
  },

  subscribeAck(onValue, onError) {
    return subscribeValue<CommandAck | null>(
      `${devicePath}/commandAck`,
      onValue,
      onError,
      null,
    )
  },

  async sendCommand(patch) {
    const { auth, db } = getFirebaseServices()
    const user = auth.currentUser
    if (!user) {
      throw new Error('Sign in with an admin account before sending commands.')
    }

    const [latestSnapshot, offsetSnapshot, connectionSnapshot] =
      await Promise.all([
        get(ref(db, `${devicePath}/latest`)),
        get(ref(db, '.info/serverTimeOffset')),
        get(ref(db, '.info/connected')),
      ])
    if (connectionSnapshot.val() !== true) {
      throw new Error('Firebase is offline: command was not sent.')
    }
    const latest = latestSnapshot.val() as PartialLatestTelemetry | null
    const offset = offsetSnapshot.val()
    const estimatedServerTime =
      Date.now() + (typeof offset === 'number' ? offset : 0)
    if (
      !latest ||
      !isDeviceOnline(latest.ts, estimatedServerTime, ONLINE_WINDOW_MS)
    ) {
      throw new Error('Device offline: commands are not sent.')
    }

    await update(ref(db, `${devicePath}/commands`), {
      ...buildFirebasePatch(patch),
      seq: increment(1),
      ts: serverTimestamp(),
      updatedBy: user.uid,
    })
  },
}
