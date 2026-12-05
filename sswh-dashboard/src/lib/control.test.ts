import { describe, expect, it } from 'vitest'
import {
  buildFlowResetPatch,
  buildOutputPatch,
  buildSensorPatch,
  buildStopAllPatch,
  deriveOutputStatus,
  getCommandDisabledReason,
  getControlDisabledReason,
} from './control'
import type { CommandAck, DeviceCommands } from '../types/telemetry'

const commands: DeviceCommands = {
  mode: 'MANUAL',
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
  resetFlow1: 2,
  resetFlow2: 0,
  resetFlow3: 0,
  ackFault: 0,
  seq: 3,
  ts: 1000,
  updatedBy: 'test',
}

const ack: CommandAck = {
  seq: 3,
  ts: 1000,
  result: 'applied',
  reason: 'OK',
}

describe('control command builders', () => {
  it('builds STOP ALL as a single MANUAL patch with all loads off', () => {
    expect(buildStopAllPatch()).toEqual({
      mode: 'MANUAL',
      pump1: false,
      pump2: false,
      pump3: false,
      valve1: false,
      valve2: false,
      valve3: false,
    })
  })

  it('builds a single output toggle, increments flow reset, and sets sensor state', () => {
    expect(buildOutputPatch('pump2', true)).toEqual({ pump2: true })
    expect(buildFlowResetPatch('resetFlow1', commands)).toEqual({
      resetFlow1: 3,
    })
    expect(buildSensorPatch('ph', false)).toEqual({
      sensorsEnabled: { ph: false },
    })
  })
})

describe('control gating', () => {
  it('requires admin, online, safe state clear, and manual mode for outputs', () => {
    expect(
      getControlDisabledReason({
        isAdmin: false,
        online: true,
        mode: 'MANUAL',
        safeState: false,
      }),
    ).toBe('Admin access is required.')
    expect(
      getControlDisabledReason({
        isAdmin: true,
        online: false,
        mode: 'MANUAL',
        safeState: false,
      }),
    ).toBe('Device offline: commands are not sent.')
    expect(
      getControlDisabledReason({
        isAdmin: true,
        online: true,
        mode: 'AUTO',
        safeState: false,
      }),
    ).toBe('Switch to MANUAL to use this.')
    expect(
      getControlDisabledReason({
        isAdmin: true,
        online: true,
        mode: 'MANUAL',
        safeState: true,
      }),
    ).toBe('Safe state is active.')
    expect(
      getControlDisabledReason({
        isAdmin: true,
        online: true,
        mode: 'MANUAL',
        safeState: false,
      }),
    ).toBeUndefined()
    expect(getCommandDisabledReason(true, false)).toBe(
      'Device offline: commands are not sent.',
    )
  })
})

describe('output acknowledgement status', () => {
  it('derives pending, no-response, applied and rejected states', () => {
    expect(
      deriveOutputStatus({
        commandSeq: 4,
        ack,
        desired: true,
        actual: false,
        commandTs: 1000,
        now: 2000,
      }).kind,
    ).toBe('pending')
    expect(
      deriveOutputStatus({
        commandSeq: 4,
        ack,
        desired: true,
        actual: false,
        commandTs: 1000,
        now: 11_000,
      }),
    ).toEqual({ kind: 'no-response', label: 'No response' })
    expect(
      deriveOutputStatus({
        commandSeq: 3,
        ack,
        desired: false,
        actual: false,
        commandTs: 1000,
        now: 2000,
      }).kind,
    ).toBe('applied')
    expect(
      deriveOutputStatus({
        commandSeq: 3,
        ack: { ...ack, reason: 'BOOT_RESET' },
        desired: true,
        actual: false,
        commandTs: 1000,
        now: 2000,
      }),
    ).toEqual({
      kind: 'rejected',
      label: 'Not applied: Device restarted, all loads are off.',
    })
  })
})
