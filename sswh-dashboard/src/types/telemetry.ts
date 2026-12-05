export type SensorKey = 'ph' | 'tds' | 'turb' | 'level' | 'waterTemp' | 'dht'

export interface SensorValidity {
  ph: boolean
  tds: boolean
  turb: boolean
  level: boolean
  waterTemp: boolean
  dht: boolean
}

export interface LatestTelemetry {
  schemaVersion: number
  ts: number
  ph: number
  tds: number
  turbidity: number
  rawPh: number
  rawTds: number
  rawTurb: number
  distanceCm: number
  levelCm: number
  levelPct: number
  waterTempC: number
  airTempC: number
  humidity: number
  flow1Lpm: number
  flow2Lpm: number
  flow3Lpm: number
  flow1TotalL: number
  flow2TotalL: number
  flow3TotalL: number
  pump1: boolean
  pump2: boolean
  pump3: boolean
  valve1: boolean
  valve2: boolean
  valve3: boolean
  mode: string
  safeState: boolean
  faultCode?: string
  ok: SensorValidity
  rssi: number
  uptimeS: number
}

export type PartialLatestTelemetry = Partial<Omit<LatestTelemetry, 'ok'>> & {
  ok?: Partial<SensorValidity>
}

export type ControlMode = 'AUTO' | 'MANUAL'

export interface SensorsEnabled {
  ph: boolean
  tds: boolean
  turb: boolean
  level: boolean
  waterTemp: boolean
  dht: boolean
}

export interface DeviceCommands {
  mode: ControlMode
  pump1: boolean
  pump2: boolean
  pump3: boolean
  valve1: boolean
  valve2: boolean
  valve3: boolean
  sensorsEnabled: SensorsEnabled
  resetFlow1: number
  resetFlow2: number
  resetFlow3: number
  ackFault: number
  seq: number
  ts: number
  updatedBy: string
}

export type CommandPatch = Partial<
  Omit<DeviceCommands, 'sensorsEnabled' | 'seq' | 'ts' | 'updatedBy'>
> & {
  sensorsEnabled?: Partial<SensorsEnabled>
}

export type CommandResult = 'applied' | 'partial' | 'rejected'

export interface CommandAck {
  seq: number
  ts: number
  result: CommandResult
  reason: string
}

export interface DeviceMeta {
  name: string
  location: string
  fwVersion: string
  tankHeightCm: number
  schemaVersion: number
}

export interface HistoryPoint {
  ts: number
  ph: number
  tds: number
  turbidity: number
  levelPct: number
  waterTempC: number
  airTempC: number
  humidity: number
  flow1Lpm: number
  flow2Lpm: number
  flow3Lpm: number
}

export type HistoryRangeHours = 1 | 6 | 24
