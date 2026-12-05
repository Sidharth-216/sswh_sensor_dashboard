import type {
  CommandAck,
  CommandPatch,
  DeviceCommands,
  SensorsEnabled,
} from '../types/telemetry'

export type OutputKey =
  'pump1' | 'pump2' | 'pump3' | 'valve1' | 'valve2' | 'valve3'

export type FlowResetKey = 'resetFlow1' | 'resetFlow2' | 'resetFlow3'

export type ControlReason =
  | 'AUTO_MODE'
  | 'SAFE_STATE'
  | 'INTERLOCK'
  | 'LOW_LEVEL'
  | 'STALE'
  | 'COOLDOWN'
  | 'BAD_VALUE'
  | 'BOOT_RESET'
  | 'MAX_RUN'
  | 'FAULT'
  | 'NET_LOSS'
  | 'OK'
  | string

export type OutputStatus =
  | { kind: 'no-ack'; label: 'No acknowledgement yet' }
  | { kind: 'pending'; label: 'Pending...' }
  | { kind: 'no-response'; label: 'No response' }
  | { kind: 'applied'; label: 'Applied' }
  | { kind: 'rejected'; label: string }

export interface ControlConditions {
  isAdmin: boolean
  online: boolean
  mode: DeviceCommands['mode']
  safeState: boolean
}

export function getControlDisabledReason(
  conditions: ControlConditions,
): string | undefined {
  if (!conditions.isAdmin) return 'Admin access is required.'
  if (!conditions.online) return 'Device offline: commands are not sent.'
  if (conditions.safeState) return 'Safe state is active.'
  if (conditions.mode !== 'MANUAL') return 'Switch to MANUAL to use this.'
  return undefined
}

export function getCommandDisabledReason(
  isAdmin: boolean,
  online: boolean,
  safeState = false,
): string | undefined {
  if (!isAdmin) return 'Admin access is required.'
  if (!online) return 'Device offline: commands are not sent.'
  if (safeState) return 'Safe state is active.'
  return undefined
}

export function buildOutputPatch(
  key: OutputKey,
  desired: boolean,
): CommandPatch {
  return { [key]: desired }
}

export function buildStopAllPatch(): CommandPatch {
  return {
    mode: 'MANUAL',
    pump1: false,
    pump2: false,
    pump3: false,
    valve1: false,
    valve2: false,
    valve3: false,
  }
}

export function buildFlowResetPatch(
  key: FlowResetKey,
  commands: DeviceCommands,
): CommandPatch {
  return { [key]: commands[key] + 1 }
}

export function buildSensorPatch(
  key: keyof SensorsEnabled,
  enabled: boolean,
): CommandPatch {
  return { sensorsEnabled: { [key]: enabled } }
}

export function getReasonMessage(reason: string): string {
  const messages: Record<string, string> = {
    AUTO_MODE: 'Switch to MANUAL before changing outputs.',
    SAFE_STATE: 'Safe state is active; outputs remain off.',
    INTERLOCK: 'Another pump or valve is already active.',
    LOW_LEVEL: 'Tank level is too low to run Pump 1.',
    STALE: 'The device reading is stale; command was not applied.',
    COOLDOWN: 'The device is in a cooldown period.',
    BAD_VALUE: 'The device rejected an invalid command value.',
    BOOT_RESET: 'Device restarted, all loads are off.',
    MAX_RUN: 'Stopped by the run-time limit.',
    FAULT: 'A device fault prevented this command.',
    NET_LOSS: 'The device lost its network connection.',
    OK: 'Command accepted.',
  }
  return reason
    .split(',')
    .map(
      (code) =>
        messages[code.trim()] ?? 'The device did not apply this setting.',
    )
    .join(' ')
}

export function deriveOutputStatus({
  commandSeq,
  ack,
  desired,
  actual,
  commandTs,
  now,
}: {
  commandSeq: number
  ack: CommandAck | null
  desired: boolean
  actual: boolean | undefined
  commandTs: number
  now: number
}): OutputStatus {
  if (!ack && commandSeq === 0) {
    return { kind: 'no-ack', label: 'No acknowledgement yet' }
  }
  if (!ack || ack.seq < commandSeq) {
    return now - commandTs >= 10_000
      ? { kind: 'no-response', label: 'No response' }
      : { kind: 'pending', label: 'Pending...' }
  }
  if (desired === actual) return { kind: 'applied', label: 'Applied' }
  return {
    kind: 'rejected',
    label: `Not applied: ${getReasonMessage(ack.reason)}`,
  }
}
