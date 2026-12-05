import { afterEach, describe, expect, it, vi } from 'vitest'
import { MockTelemetrySource } from './mockSource'
import type { CommandAck, PartialLatestTelemetry } from '../types/telemetry'

async function processNextCommand(source: MockTelemetrySource) {
  void source
  await vi.advanceTimersByTimeAsync(1_600)
}

function captureAck(source: MockTelemetrySource) {
  let latestAck: CommandAck | undefined
  source.subscribeAck((value) => {
    if (value) latestAck = value
  })
  return () => latestAck
}

describe('MockTelemetrySource command processing', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('rejects output writes in AUTO, during safe state, on interlock, and at low level', async () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const source = new MockTelemetrySource()
    const getAck = captureAck(source)

    await source.sendCommand({ pump2: true })
    await processNextCommand(source)
    expect(getAck()?.reason).toBe('AUTO_MODE')

    source.trigger('safe-state')
    await source.sendCommand({ pump2: true })
    await processNextCommand(source)
    expect(getAck()?.reason).toBe('SAFE_STATE')

    source.trigger('reset')
    await source.sendCommand({ mode: 'MANUAL' })
    await processNextCommand(source)
    await source.sendCommand({ pump2: true })
    await processNextCommand(source)
    expect(getAck()?.reason).toBe('INTERLOCK')

    await source.sendCommand({ pump1: false })
    await processNextCommand(source)
    source.trigger('low-level')
    await source.sendCommand({ pump1: true })
    await processNextCommand(source)
    expect(getAck()?.reason).toBe('LOW_LEVEL')
  })

  it('applies STOP ALL, sensor changes, flow resets, and fault acknowledgement', async () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const source = new MockTelemetrySource()
    let latest: PartialLatestTelemetry | undefined
    source.subscribeLatest((value) => {
      if (value) latest = value
    })
    const getAck = captureAck(source)

    await source.sendCommand({ resetFlow1: 1 })
    await processNextCommand(source)
    expect(latest?.flow1TotalL).toBe(0)

    await source.sendCommand({ sensorsEnabled: { ph: false } })
    await processNextCommand(source)
    expect(latest?.ok?.ph).toBe(false)

    source.trigger('inject-fault')
    await source.sendCommand({ ackFault: 1 })
    await processNextCommand(source)
    expect(latest?.safeState).toBe(false)
    expect(latest?.faultCode).toBe('NONE')

    await source.sendCommand({
      mode: 'MANUAL',
      pump1: false,
      pump2: false,
      pump3: false,
      valve1: false,
      valve2: false,
      valve3: false,
    })
    await processNextCommand(source)
    expect(latest?.pump1).toBe(false)
    expect(latest?.mode).toBe('MANUAL')
    expect(getAck()?.result).toBe('applied')
  })

  it('records a restart rejection and leaves commands unacknowledged when unresponsive', async () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const source = new MockTelemetrySource()
    const getAck = captureAck(source)

    await source.sendCommand({ mode: 'MANUAL' })
    await processNextCommand(source)
    source.trigger('device-restart')
    expect(getAck()?.reason).toBe('BOOT_RESET')

    source.trigger('stop-responding')
    const previousAckSeq = getAck()?.seq
    await source.sendCommand({ pump1: false })
    expect(getAck()?.seq).toBe(previousAckSeq)
  })

  it('stops a pump after the simulated run-time limit', async () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const source = new MockTelemetrySource()
    let latest: PartialLatestTelemetry | undefined
    source.subscribeLatest((value) => {
      if (value) latest = value
    })
    const getAck = captureAck(source)

    await source.sendCommand({ mode: 'MANUAL' })
    await processNextCommand(source)
    await source.sendCommand({ pump1: false })
    await processNextCommand(source)
    await source.sendCommand({ pump1: true })
    await processNextCommand(source)
    await vi.advanceTimersByTimeAsync(61_000)

    expect(latest?.pump1).toBe(false)
    expect(getAck()?.reason).toBe('MAX_RUN')
  })

  it('does not report a run-time limit after safe state already stopped the pump', async () => {
    vi.useFakeTimers()
    const source = new MockTelemetrySource()
    let latest: PartialLatestTelemetry | undefined
    source.subscribeLatest((value) => {
      if (value) latest = value
    })
    const getAck = captureAck(source)
    source.trigger('safe-state')

    await vi.advanceTimersByTimeAsync(61_000)

    expect(latest?.pump1).toBe(false)
    expect(getAck()?.reason).not.toBe('MAX_RUN')
  })

  it('does not queue a command while offline', async () => {
    vi.useFakeTimers()
    const source = new MockTelemetrySource()
    source.trigger('offline')
    await expect(source.sendCommand({ mode: 'MANUAL' })).rejects.toThrow(
      'Device offline: commands are not sent.',
    )
  })
})
