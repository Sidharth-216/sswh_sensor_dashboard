import type {
  DeviceMeta,
  CommandAck,
  CommandPatch,
  DeviceCommands,
  HistoryPoint,
  PartialLatestTelemetry,
} from '../types/telemetry'

export type Unsubscribe = () => void
export type DataErrorHandler = (error: Error) => void

export interface TelemetrySource {
  subscribeLatest(
    onValue: (value: PartialLatestTelemetry | null) => void,
    onError?: DataErrorHandler,
  ): Unsubscribe
  subscribeMeta(
    onValue: (value: DeviceMeta | null) => void,
    onError?: DataErrorHandler,
  ): Unsubscribe
  subscribeServerTimeOffset(
    onValue: (offsetMs: number) => void,
    onError?: DataErrorHandler,
  ): Unsubscribe
  queryHistory(startTs: number, endTs: number): Promise<HistoryPoint[]>
  subscribeCommands(
    onValue: (value: DeviceCommands) => void,
    onError?: DataErrorHandler,
  ): Unsubscribe
  subscribeAck(
    onValue: (value: CommandAck | null) => void,
    onError?: DataErrorHandler,
  ): Unsubscribe
  sendCommand(patch: CommandPatch): Promise<void>
}

export type MockEvent =
  | 'invalidate-ph'
  | 'safe-state'
  | 'offline'
  | 'toggle-actuators'
  | 'device-restart'
  | 'inject-fault'
  | 'stop-responding'
  | 'low-level'
  | 'reset'

export interface ControllableTelemetrySource extends TelemetrySource {
  trigger(event: MockEvent): void
}
