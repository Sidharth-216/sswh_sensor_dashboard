import { afterEach, describe, expect, it, vi } from 'vitest'
import { DemoTelemetrySource } from './demoSource'
import type { PartialLatestTelemetry } from '../types/telemetry'

describe('DemoTelemetrySource', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('updates readings and tank level every 3.5 seconds and cleans up on unsubscribe', async () => {
    vi.useFakeTimers()
    const source = new DemoTelemetrySource()
    const snapshots: PartialLatestTelemetry[] = []

    const unsubscribe = source.subscribeLatest((value) => {
      if (value) snapshots.push(value)
    })

    expect(snapshots).toHaveLength(1)
    const initial = snapshots[0]

    await vi.advanceTimersByTimeAsync(3_500)
    expect(snapshots).toHaveLength(2)
    const second = snapshots[1]

    expect(second.levelPct).not.toBe(initial.levelPct)
    expect(second.levelCm).not.toBe(initial.levelCm)
    expect(second.distanceCm).not.toBe(initial.distanceCm)
    expect(second.ph).not.toBe(initial.ph)
    expect(second.tds).not.toBe(initial.tds)
    expect(second.flow1TotalL).toBeGreaterThan(initial.flow1TotalL ?? 0)

    await vi.advanceTimersByTimeAsync(3_500)
    expect(snapshots).toHaveLength(3)

    unsubscribe()
    await vi.advanceTimersByTimeAsync(7_000)
    expect(snapshots).toHaveLength(3)
  })

  it('provides 24h history and processes control commands locally', async () => {
    vi.useFakeTimers()
    const source = new DemoTelemetrySource()
    let latest: PartialLatestTelemetry | undefined
    const unsubscribe = source.subscribeLatest((value) => {
      if (value) latest = value
    })

    const now = Date.now()
    const points = await source.queryHistory(now - 60 * 60 * 1000, now)
    expect(points.length).toBeGreaterThan(10)

    await source.sendCommand({ mode: 'MANUAL' })
    await vi.advanceTimersByTimeAsync(400)
    expect(latest?.mode).toBe('MANUAL')

    await source.sendCommand({ pump1: false })
    await vi.advanceTimersByTimeAsync(400)
    expect(latest?.pump1).toBe(false)

    unsubscribe()
  })
})
