import { HISTORY_SAMPLE_INTERVAL_MS } from '../config/constants'
import { isDeviceOnline } from '../lib/status'
import type {
  CommandAck,
  CommandPatch,
  DeviceCommands,
  DeviceMeta,
  HistoryPoint,
  LatestTelemetry,
  PartialLatestTelemetry,
} from '../types/telemetry'
import type { DataErrorHandler, TelemetrySource, Unsubscribe } from './source'

const DEMO_INTERVAL_MS = 3_500
const TANK_HEIGHT_CM = 40
const OUTPUT_KEYS = [
  'pump1',
  'pump2',
  'pump3',
  'valve1',
  'valve2',
  'valve3',
] as const
const SENSOR_KEYS = ['ph', 'tds', 'turb', 'level', 'waterTemp', 'dht'] as const

const demoMeta: DeviceMeta = {
  name: 'SSWH Prototype 1 (Demo)',
  location: 'Lab · Live Simulation',
  fwVersion: 'v1.4.2-demo',
  tankHeightCm: TANK_HEIGHT_CM,
  schemaVersion: 1,
}

function buildDemoHistory(now: number): HistoryPoint[] {
  const start = now - 24 * 60 * 60 * 1000
  const count = Math.floor((24 * 60 * 60 * 1000) / HISTORY_SAMPLE_INTERVAL_MS)

  return Array.from({ length: count + 1 }, (_, index) => {
    const ts = start + index * HISTORY_SAMPLE_INTERVAL_MS
    const hour = index / 60
    return {
      ts,
      ph: Number((7.12 + Math.sin(hour / 2.4) * 0.18).toFixed(2)),
      tds: Math.round(
        218 + Math.sin(hour / 3.1) * 34 + Math.cos(hour / 6) * 14,
      ),
      turbidity: Number(
        Math.max(0.25, 0.82 + Math.sin(hour / 1.7) * 0.34).toFixed(2),
      ),
      levelPct: Number((62 + Math.sin(hour / 4.2) * 16).toFixed(1)),
      waterTempC: Number((27.2 + Math.sin(hour / 5.5) * 1.1).toFixed(1)),
      airTempC: Number((29.3 + Math.sin(hour / 3.8) * 2.1).toFixed(1)),
      humidity: Number((58.5 + Math.cos(hour / 4.5) * 7.5).toFixed(1)),
      flow1Lpm: Number(
        Math.max(0, 1.4 + Math.sin(hour / 0.7) * 1.1).toFixed(2),
      ),
      flow2Lpm: Number(
        Math.max(0, 0.55 + Math.cos(hour / 0.9) * 0.45).toFixed(2),
      ),
      flow3Lpm: Number(
        Math.max(0, 0.4 + Math.sin(hour / 1.2) * 0.35).toFixed(2),
      ),
    }
  })
}

export class DemoTelemetrySource implements TelemetrySource {
  private latestListeners = new Set<
    (value: PartialLatestTelemetry | null) => void
  >()
  private metaListeners = new Set<(value: DeviceMeta | null) => void>()
  private commandsListeners = new Set<(value: DeviceCommands) => void>()
  private ackListeners = new Set<(value: CommandAck | null) => void>()
  private timer: ReturnType<typeof setInterval> | undefined
  private pendingAckTimeout: ReturnType<typeof setTimeout> | undefined
  private step = 0
  private bootTime = Date.now()
  private latest: LatestTelemetry
  private commands: DeviceCommands
  private ack: CommandAck

  constructor() {
    this.commands = {
      mode: 'AUTO',
      pump1: true,
      pump2: false,
      pump3: true,
      valve1: true,
      valve2: false,
      valve3: true,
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
      updatedBy: 'demo-operator',
    }
    this.ack = {
      seq: 0,
      ts: Date.now(),
      result: 'applied',
      reason: 'OK',
    }
    this.latest = this.buildReading(0, {
      flow1TotalL: 18.6,
      flow2TotalL: 4.2,
      flow3TotalL: 9.4,
    })
  }

  subscribeLatest(
    onValue: (value: PartialLatestTelemetry | null) => void,
    _onError?: DataErrorHandler,
  ): Unsubscribe {
    void _onError
    this.latestListeners.add(onValue)
    this.latest = { ...this.latest, ts: Date.now() }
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

  subscribeMeta(
    onValue: (value: DeviceMeta | null) => void,
    _onError?: DataErrorHandler,
  ): Unsubscribe {
    void _onError
    this.metaListeners.add(onValue)
    onValue(demoMeta)
    return () => {
      this.metaListeners.delete(onValue)
    }
  }

  subscribeServerTimeOffset(
    onValue: (offsetMs: number) => void,
    _onError?: DataErrorHandler,
  ): Unsubscribe {
    void _onError
    onValue(0)
    return () => undefined
  }

  async queryHistory(startTs: number, endTs: number): Promise<HistoryPoint[]> {
    const history = buildDemoHistory(Date.now())
    return history.filter((point) => point.ts >= startTs && point.ts <= endTs)
  }

  subscribeCommands(
    onValue: (value: DeviceCommands) => void,
    _onError?: DataErrorHandler,
  ): Unsubscribe {
    void _onError
    this.commandsListeners.add(onValue)
    onValue(this.commands)
    return () => {
      this.commandsListeners.delete(onValue)
    }
  }

  subscribeAck(
    onValue: (value: CommandAck | null) => void,
    _onError?: DataErrorHandler,
  ): Unsubscribe {
    void _onError
    this.ackListeners.add(onValue)
    onValue(this.ack)
    return () => {
      this.ackListeners.delete(onValue)
    }
  }

  async sendCommand(patch: CommandPatch): Promise<void> {
    if (!isDeviceOnline(this.latest.ts, Date.now(), 20_000)) {
      this.latest = { ...this.latest, ts: Date.now() }
    }

    this.commands = {
      ...this.commands,
      ...patch,
      sensorsEnabled: {
        ...this.commands.sensorsEnabled,
        ...patch.sensorsEnabled,
      },
      seq: this.commands.seq + 1,
      ts: Date.now(),
      updatedBy: 'demo-operator',
    }
    this.notifyCommands()

    const sequence = this.commands.seq
    if (this.pendingAckTimeout) {
      clearTimeout(this.pendingAckTimeout)
    }
    this.pendingAckTimeout = setTimeout(() => {
      this.pendingAckTimeout = undefined
      this.applyCommand(patch, sequence)
    }, 350)
  }

  private applyCommand(patch: CommandPatch, sequence: number) {
    const isStopAll =
      patch.mode === 'MANUAL' &&
      patch.pump1 === false &&
      patch.pump2 === false &&
      patch.pump3 === false &&
      patch.valve1 === false &&
      patch.valve2 === false &&
      patch.valve3 === false

    const hasOutputChange = OUTPUT_KEYS.some((key) => patch[key] !== undefined)
    if (hasOutputChange && !isStopAll && this.commands.mode === 'AUTO') {
      this.setAck(sequence, 'rejected', 'AUTO_MODE')
      return
    }

    const updates: Partial<LatestTelemetry> = { ts: Date.now() }
    if (patch.mode) updates.mode = patch.mode
    OUTPUT_KEYS.forEach((key) => {
      if (patch[key] !== undefined) updates[key] = patch[key]
    })

    if (patch.sensorsEnabled) {
      const nextOk = { ...this.latest.ok }
      SENSOR_KEYS.forEach((key) => {
        nextOk[key] = this.commands.sensorsEnabled[key]
      })
      updates.ok = nextOk
    }

    if (patch.resetFlow1 !== undefined) updates.flow1TotalL = 0
    if (patch.resetFlow2 !== undefined) updates.flow2TotalL = 0
    if (patch.resetFlow3 !== undefined) updates.flow3TotalL = 0

    let safeState = this.latest.safeState
    let faultCode = this.latest.faultCode
    if (patch.ackFault !== undefined) {
      safeState = false
      faultCode = 'NONE'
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

  private buildReading(
    step: number,
    prevTotals: {
      flow1TotalL: number
      flow2TotalL: number
      flow3TotalL: number
    },
  ): LatestTelemetry {
    const now = Date.now()
    const levelPct = Number((60 + Math.sin(step * 0.45) * 19).toFixed(1))
    const levelCm = Number(((levelPct / 100) * TANK_HEIGHT_CM).toFixed(1))
    const distanceCm = Number((TANK_HEIGHT_CM - levelCm).toFixed(1))

    const pump1 = this.latest?.pump1 ?? true
    const pump2 = this.latest?.pump2 ?? false
    const pump3 = this.latest?.pump3 ?? true
    const valve1 = this.latest?.valve1 ?? true
    const valve2 = this.latest?.valve2 ?? false
    const valve3 = this.latest?.valve3 ?? true

    const flow1Lpm = pump1
      ? Number((2.4 + Math.sin(step * 0.65) * 0.55).toFixed(1))
      : 0
    const flow2Lpm =
      pump2 || valve2
        ? Number((1.1 + Math.cos(step * 0.55) * 0.35).toFixed(1))
        : Number((0.3 + Math.abs(Math.sin(step * 0.4)) * 0.25).toFixed(1))
    const flow3Lpm =
      pump3 || valve3
        ? Number((1.6 + Math.sin(step * 0.5 + 1.1) * 0.4).toFixed(1))
        : 0

    const intervalMinutes = DEMO_INTERVAL_MS / 60_000
    const flow1TotalL = Number(
      (prevTotals.flow1TotalL + flow1Lpm * intervalMinutes).toFixed(2),
    )
    const flow2TotalL = Number(
      (prevTotals.flow2TotalL + flow2Lpm * intervalMinutes).toFixed(2),
    )
    const flow3TotalL = Number(
      (prevTotals.flow3TotalL + flow3Lpm * intervalMinutes).toFixed(2),
    )

    const sensors = this.commands.sensorsEnabled
    const ph = sensors.ph
      ? Number((7.12 + Math.sin(step * 0.55) * 0.24).toFixed(2))
      : 0
    const tds = sensors.tds
      ? Math.round(218 + Math.sin(step * 0.48) * 32 + Math.cos(step * 0.9) * 8)
      : 0
    const turbidity = sensors.turb
      ? Number(Math.max(0.25, 0.84 + Math.sin(step * 0.62) * 0.36).toFixed(2))
      : 0

    return {
      schemaVersion: 1,
      ts: now,
      ph,
      tds,
      turbidity,
      rawPh: sensors.ph ? Math.round(1890 + Math.sin(step * 0.55) * 45) : 0,
      rawTds: sensors.tds ? Math.round(760 + Math.sin(step * 0.48) * 38) : 0,
      rawTurb: sensors.turb ? Math.round(2310 + Math.sin(step * 0.62) * 52) : 0,
      distanceCm: sensors.level ? distanceCm : 0,
      levelCm: sensors.level ? levelCm : 0,
      levelPct: sensors.level ? levelPct : 0,
      waterTempC: sensors.waterTemp
        ? Number((27.3 + Math.sin(step * 0.35) * 0.9).toFixed(1))
        : 0,
      airTempC: sensors.dht
        ? Number((29.2 + Math.cos(step * 0.3) * 1.4).toFixed(1))
        : 0,
      humidity: sensors.dht
        ? Number((58.4 + Math.sin(step * 0.4) * 4.2).toFixed(1))
        : 0,
      flow1Lpm,
      flow2Lpm,
      flow3Lpm,
      flow1TotalL,
      flow2TotalL,
      flow3TotalL,
      pump1,
      pump2,
      pump3,
      valve1,
      valve2,
      valve3,
      mode: this.latest?.mode ?? this.commands.mode,
      safeState: this.latest?.safeState ?? false,
      faultCode: this.latest?.faultCode ?? 'NONE',
      ok: {
        ph: sensors.ph,
        tds: sensors.tds,
        turb: sensors.turb,
        level: sensors.level,
        waterTemp: sensors.waterTemp,
        dht: sensors.dht,
      },
      rssi: Math.round(-61 + Math.sin(step * 0.5) * 3),
      uptimeS: 5230 + Math.floor((now - this.bootTime) / 1000),
    }
  }

  private startTimer() {
    if (this.timer) return
    this.timer = setInterval(() => {
      this.step += 1
      this.latest = this.buildReading(this.step, {
        flow1TotalL: this.latest.flow1TotalL,
        flow2TotalL: this.latest.flow2TotalL,
        flow3TotalL: this.latest.flow3TotalL,
      })
      this.notifyLatest()
    }, DEMO_INTERVAL_MS)
  }

  private notifyLatest() {
    this.latestListeners.forEach((listener) => listener(this.latest))
  }

  private notifyCommands() {
    this.commandsListeners.forEach((listener) => listener(this.commands))
  }
}

export const demoSource = new DemoTelemetrySource()
