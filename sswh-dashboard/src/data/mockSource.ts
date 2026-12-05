import { HISTORY_SAMPLE_INTERVAL_MS } from '../config/constants'
import type {
  CommandAck,
  CommandPatch,
  DeviceCommands,
  DeviceMeta,
  HistoryPoint,
  LatestTelemetry,
  PartialLatestTelemetry,
} from '../types/telemetry'
import { isDeviceOnline } from '../lib/status'
import type {
  ControllableTelemetrySource,
  MockEvent,
  Unsubscribe,
} from './source'

const SAMPLE_INTERVAL_MS = 5_000
const MOCK_BOOT_TIME = Date.now()
const OUTPUT_KEYS = [
  'pump1',
  'pump2',
  'pump3',
  'valve1',
  'valve2',
  'valve3',
] as const
const PUMP_KEYS = ['pump1', 'pump2', 'pump3'] as const
const VALVE_KEYS = ['valve1', 'valve2', 'valve3'] as const
const SENSOR_KEYS = ['ph', 'tds', 'turb', 'level', 'waterTemp', 'dht'] as const

const mockMeta: DeviceMeta = {
  name: 'SSWH Demo Device',
  location: 'Location not set',
  fwVersion: 'Mock firmware',
  tankHeightCm: 40,
  schemaVersion: 1,
}

function makeHistory(): HistoryPoint[] {
  const now = Date.now()
  const start = now - 24 * 60 * 60 * 1000
  const count = (24 * 60 * 60 * 1000) / HISTORY_SAMPLE_INTERVAL_MS

  return Array.from({ length: count + 1 }, (_, index) => {
    const ts = start + index * HISTORY_SAMPLE_INTERVAL_MS
    const hour = index / 60
    return {
      ts,
      ph: 7.12 + Math.sin(hour / 2.8) * 0.13,
      tds: 214 + Math.sin(hour / 3.5) * 30 + Math.cos(hour / 7) * 15,
      turbidity: Math.max(0.2, 0.8 + Math.sin(hour / 1.8) * 0.3),
      levelPct: 60 + Math.sin(hour / 5) * 9,
      waterTempC: 27.4 + Math.sin(hour / 6) * 1.1,
      airTempC: 29.1 + Math.sin(hour / 4) * 2.2,
      humidity: 58.3 + Math.cos(hour / 5) * 8,
      flow1Lpm: Math.max(0, 1.1 + Math.sin(hour / 0.65) * 1.3),
      flow2Lpm: Math.max(0, 0.6 + Math.cos(hour / 0.9) * 0.6),
      flow3Lpm: Math.max(0, 0.35 + Math.sin(hour / 1.2) * 0.4),
    }
  })
}

export class MockTelemetrySource implements ControllableTelemetrySource {
  private latestListeners = new Set<
    (value: PartialLatestTelemetry | null) => void
  >()
  private metaListeners = new Set<(value: DeviceMeta | null) => void>()
  private commandsListeners = new Set<(value: DeviceCommands) => void>()
  private ackListeners = new Set<(value: CommandAck | null) => void>()
  private invalidPh = false
  private forcedSafeState = false
  private offlineUntil = 0
  private lowLevel = false
  private stopResponding = false
  private timer: ReturnType<typeof setInterval> | undefined
  private lastCommandDueAt = Date.now()
  private readonly scheduledCommands = new Set<ReturnType<typeof setTimeout>>()
  private latest: LatestTelemetry = this.createReading()
  private commands: DeviceCommands = {
    mode: 'AUTO',
    pump1: true,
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
    ts: Date.now(),
    updatedBy: 'mock-admin',
  }
  private ack: CommandAck = {
    seq: 0,
    ts: Date.now(),
    result: 'applied',
    reason: 'OK',
  }
  private readonly pumpRunSince = new Map<(typeof PUMP_KEYS)[number], number>()
  private readonly history = makeHistory()

  constructor() {
    this.pumpRunSince.set('pump1', Date.now())
  }

  subscribeLatest(
    onValue: (value: PartialLatestTelemetry | null) => void,
  ): Unsubscribe {
    this.latestListeners.add(onValue)
    onValue(this.latest)
    this.startTimer()
    return () => {
      this.latestListeners.delete(onValue)
      if (this.latestListeners.size === 0 && this.timer) {
        clearInterval(this.timer)
        this.timer = undefined
      }
    }
  }

  subscribeMeta(onValue: (value: DeviceMeta | null) => void): Unsubscribe {
    this.metaListeners.add(onValue)
    onValue(mockMeta)
    return () => this.metaListeners.delete(onValue)
  }

  subscribeServerTimeOffset(onValue: (offsetMs: number) => void): Unsubscribe {
    onValue(0)
    return () => undefined
  }

  async queryHistory(startTs: number, endTs: number): Promise<HistoryPoint[]> {
    return this.history.filter(
      (point) => point.ts >= startTs && point.ts <= endTs,
    )
  }

  subscribeCommands(onValue: (value: DeviceCommands) => void): Unsubscribe {
    this.commandsListeners.add(onValue)
    onValue(this.commands)
    return () => this.commandsListeners.delete(onValue)
  }

  subscribeAck(onValue: (value: CommandAck | null) => void): Unsubscribe {
    this.ackListeners.add(onValue)
    onValue(this.ack)
    return () => this.ackListeners.delete(onValue)
  }

  async sendCommand(patch: CommandPatch): Promise<void> {
    if (!isDeviceOnline(this.latest.ts, Date.now(), 20_000)) {
      throw new Error('Device offline: commands are not sent.')
    }

    const previousCommands = this.commands
    this.commands = {
      ...this.commands,
      ...patch,
      sensorsEnabled: {
        ...this.commands.sensorsEnabled,
        ...patch.sensorsEnabled,
      },
      seq: this.commands.seq + 1,
      ts: Date.now(),
      updatedBy: 'mock-admin',
    }
    this.notifyCommands()

    const sequence = this.commands.seq
    if (this.stopResponding) return

    const dueAt =
      Math.max(Date.now(), this.lastCommandDueAt) +
      500 +
      Math.floor(Math.random() * 1001)
    this.lastCommandDueAt = dueAt
    const timeout = setTimeout(() => {
      this.scheduledCommands.delete(timeout)
      this.processCommand(patch, previousCommands, sequence)
    }, dueAt - Date.now())
    this.scheduledCommands.add(timeout)
  }

  trigger(event: MockEvent) {
    if (event === 'invalidate-ph') {
      this.invalidPh = !this.invalidPh
      this.publishReading()
      return
    }
    if (event === 'safe-state') {
      this.forcedSafeState = !this.forcedSafeState
      this.publishReading()
      return
    }
    if (event === 'offline') {
      this.offlineUntil = Date.now() + 30_000
      this.latest = { ...this.latest, ts: Date.now() - 30_001 }
      this.notifyLatest()
      return
    }
    if (event === 'toggle-actuators') {
      this.latest = {
        ...this.latest,
        ts: Date.now(),
        pump1: !this.latest.pump1,
        valve1: !this.latest.valve1,
      }
      this.notifyLatest()
      return
    }
    if (event === 'device-restart') {
      this.pumpRunSince.clear()
      this.latest = {
        ...this.latest,
        ts: Date.now(),
        pump1: false,
        pump2: false,
        pump3: false,
        valve1: false,
        valve2: false,
        valve3: false,
      }
      this.notifyLatest()
      this.setAck(this.commands.seq, 'rejected', 'BOOT_RESET')
      return
    }
    if (event === 'inject-fault') {
      this.forcedSafeState = true
      this.latest = {
        ...this.latest,
        ts: Date.now(),
        faultCode: 'LEVEL_SENSOR',
        safeState: true,
        pump1: false,
        pump2: false,
        pump3: false,
        valve1: false,
        valve2: false,
        valve3: false,
      }
      this.pumpRunSince.clear()
      this.notifyLatest()
      this.setAck(this.commands.seq, 'rejected', 'FAULT')
      return
    }
    if (event === 'stop-responding') {
      this.stopResponding = !this.stopResponding
      return
    }
    if (event === 'low-level') {
      this.lowLevel = !this.lowLevel
      this.publishReading()
      return
    }
    this.scheduledCommands.forEach(clearTimeout)
    this.scheduledCommands.clear()
    this.invalidPh = false
    this.forcedSafeState = false
    this.offlineUntil = 0
    this.lowLevel = false
    this.stopResponding = false
    this.lastCommandDueAt = Date.now()
    this.pumpRunSince.clear()
    this.pumpRunSince.set('pump1', Date.now())
    this.commands = {
      mode: 'AUTO',
      pump1: true,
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
      ts: Date.now(),
      updatedBy: 'mock-admin',
    }
    this.latest = this.createReading()
    this.setAck(0, 'applied', 'OK')
    this.notifyLatest()
    this.notifyCommands()
  }

  private processCommand(
    patch: CommandPatch,
    previousCommands: DeviceCommands,
    sequence: number,
  ) {
    const isStopAll =
      patch.mode === 'MANUAL' &&
      OUTPUT_KEYS.every((key) => patch[key] === false)
    const isFaultAck = patch.ackFault !== undefined
    const outputChanges = OUTPUT_KEYS.filter(
      (key) => patch[key] !== undefined && patch[key] !== previousCommands[key],
    )

    if (this.latest.safeState && !isStopAll && !isFaultAck) {
      this.setAck(sequence, 'rejected', 'SAFE_STATE')
      return
    }

    if (outputChanges.length && this.latest.mode === 'AUTO' && !isStopAll) {
      this.setAck(sequence, 'rejected', 'AUTO_MODE')
      return
    }

    if (patch.pump1 === true && this.lowLevel && !isStopAll) {
      this.setAck(sequence, 'rejected', 'LOW_LEVEL')
      return
    }

    const pumpOnConflict = PUMP_KEYS.some(
      (key) =>
        patch[key] === true &&
        PUMP_KEYS.some(
          (other) =>
            other !== key &&
            this.latest[other] === true &&
            patch[other] !== false,
        ),
    )
    const valveOnConflict = VALVE_KEYS.some(
      (key) =>
        patch[key] === true &&
        VALVE_KEYS.some(
          (other) =>
            other !== key &&
            this.latest[other] === true &&
            patch[other] !== false,
        ),
    )
    if ((pumpOnConflict || valveOnConflict) && !isStopAll) {
      this.setAck(sequence, 'rejected', 'INTERLOCK')
      return
    }

    const updates: Partial<LatestTelemetry> = { ts: Date.now() }
    if (patch.mode) updates.mode = patch.mode
    OUTPUT_KEYS.forEach((key) => {
      if (patch[key] !== undefined) updates[key] = patch[key]
    })
    if (patch.sensorsEnabled) {
      const sensorValidity: Partial<LatestTelemetry['ok']> = {}
      SENSOR_KEYS.forEach((key) => {
        const enabled = this.commands.sensorsEnabled[key]
        if (key === 'dht') {
          sensorValidity.dht = enabled
        } else {
          sensorValidity[key] = enabled
        }
      })
      updates.ok = { ...this.latest.ok, ...sensorValidity }
    }
    if (patch.resetFlow1 !== undefined) updates.flow1TotalL = 0
    if (patch.resetFlow2 !== undefined) updates.flow2TotalL = 0
    if (patch.resetFlow3 !== undefined) updates.flow3TotalL = 0

    let safeState = this.latest.safeState
    let faultCode = this.latest.faultCode
    if (isFaultAck) {
      safeState = false
      faultCode = 'NONE'
      this.forcedSafeState = false
    }
    if (isStopAll) {
      this.pumpRunSince.clear()
    } else {
      PUMP_KEYS.forEach((key) => {
        if (patch[key] === true) this.pumpRunSince.set(key, Date.now())
        if (patch[key] === false) this.pumpRunSince.delete(key)
      })
    }

    this.latest = {
      ...this.latest,
      ...updates,
      safeState,
      faultCode,
    }
    this.notifyLatest()
    this.setAck(sequence, 'applied', 'OK')
  }

  private setAck(seq: number, result: CommandAck['result'], reason: string) {
    this.ack = { seq, ts: Date.now(), result, reason }
    this.ackListeners.forEach((listener) => listener(this.ack))
  }

  private createReading(): LatestTelemetry {
    const now = Date.now()
    const elapsedMinutes = (now - MOCK_BOOT_TIME) / 60_000
    const reading: LatestTelemetry = {
      schemaVersion: 1,
      ts: now,
      ph: 7.12 + Math.sin(elapsedMinutes / 5) * 0.04,
      tds: 214 + Math.sin(elapsedMinutes / 7) * 14,
      turbidity: Math.max(0.2, 0.8 + Math.sin(elapsedMinutes / 6) * 0.16),
      rawPh: 1890,
      rawTds: 760,
      rawTurb: 2310,
      distanceCm: 14.2,
      levelCm: 25.8,
      levelPct: 64.5,
      waterTempC: 27.4 + Math.sin(elapsedMinutes / 10) * 0.3,
      airTempC: 29.1 + Math.sin(elapsedMinutes / 8) * 0.6,
      humidity: 58.3 + Math.sin(elapsedMinutes / 9) * 1.2,
      flow1Lpm: 2.4 + Math.sin(elapsedMinutes / 2) * 0.25,
      flow2Lpm: 0,
      flow3Lpm: 0,
      flow1TotalL: 18.6 + (now - MOCK_BOOT_TIME) / 3_600_000,
      flow2TotalL: 0,
      flow3TotalL: 0,
      pump1: true,
      pump2: false,
      pump3: false,
      valve1: false,
      valve2: false,
      valve3: false,
      mode: 'AUTO',
      safeState: false,
      faultCode: 'NONE',
      ok: {
        ph: true,
        tds: true,
        turb: true,
        level: true,
        waterTemp: true,
        dht: true,
      },
      rssi: -61,
      uptimeS: 5230 + Math.floor((now - MOCK_BOOT_TIME) / 1000),
    }

    if (this.lowLevel) {
      reading.levelPct = 5
      reading.levelCm = 2
    }

    if (this.invalidPh) {
      reading.ph = 0
      reading.rawPh = 0
      reading.ok.ph = false
    }
    if (this.forcedSafeState) {
      reading.safeState = true
      reading.pump1 = false
      reading.pump2 = false
      reading.pump3 = false
      reading.valve1 = false
      reading.valve2 = false
      reading.valve3 = false
    }
    return reading
  }

  private publishReading() {
    const reading = this.createReading()
    this.latest = {
      ...reading,
      mode: this.latest.mode,
      pump1: this.forcedSafeState ? false : this.latest.pump1,
      pump2: this.forcedSafeState ? false : this.latest.pump2,
      pump3: this.forcedSafeState ? false : this.latest.pump3,
      valve1: this.forcedSafeState ? false : this.latest.valve1,
      valve2: this.forcedSafeState ? false : this.latest.valve2,
      valve3: this.forcedSafeState ? false : this.latest.valve3,
      flow1TotalL: this.latest.flow1TotalL,
      flow2TotalL: this.latest.flow2TotalL,
      flow3TotalL: this.latest.flow3TotalL,
      safeState: this.forcedSafeState || this.latest.safeState,
      faultCode: this.latest.faultCode ?? 'NONE',
      ok: {
        ...reading.ok,
        ...this.latest.ok,
        ph: !this.invalidPh && this.commands.sensorsEnabled.ph,
        tds: this.commands.sensorsEnabled.tds,
        turb: this.commands.sensorsEnabled.turb,
        level: this.commands.sensorsEnabled.level,
        waterTemp: this.commands.sensorsEnabled.waterTemp,
        dht: this.commands.sensorsEnabled.dht,
      },
    }
    this.notifyLatest()
  }

  private notifyLatest() {
    this.latestListeners.forEach((listener) => listener(this.latest))
  }

  private startTimer() {
    if (this.timer) return
    this.timer = setInterval(() => {
      if (Date.now() < this.offlineUntil) return
      this.enforceMaxRun()
      this.publishReading()
    }, SAMPLE_INTERVAL_MS)
  }

  private enforceMaxRun() {
    const now = Date.now()
    for (const key of PUMP_KEYS) {
      const started = this.pumpRunSince.get(key)
      if (started === undefined) continue
      if (this.latest[key] !== true) {
        this.pumpRunSince.delete(key)
        continue
      }
      if (now - started < 60_000) continue
      this.pumpRunSince.delete(key)
      this.latest = { ...this.latest, [key]: false, ts: now }
      this.notifyLatest()
      this.setAck(this.commands.seq, 'rejected', 'MAX_RUN')
    }
  }

  private notifyCommands() {
    this.commandsListeners.forEach((listener) => listener(this.commands))
  }
}

export const mockSource = new MockTelemetrySource()
