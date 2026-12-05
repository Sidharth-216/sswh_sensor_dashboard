import { describe, expect, it } from 'vitest'
import type { HistoryPoint } from '../types/telemetry'
import { downsampleHistory } from './history'

function makePoints(count: number): HistoryPoint[] {
  return Array.from({ length: count }, (_, ts) => ({
    ts,
    ph: 7,
    tds: 200,
    turbidity: 0.8,
    levelPct: 60,
    waterTempC: 27,
    airTempC: 29,
    humidity: 58,
    flow1Lpm: 2,
    flow2Lpm: 0,
    flow3Lpm: 0,
  }))
}

describe('downsampleHistory', () => {
  it('keeps every point within the limit and the full-range endpoints', () => {
    const points = makePoints(1441)
    const sampled = downsampleHistory(points, 500)

    expect(sampled).toHaveLength(500)
    expect(sampled[0]).toBe(points[0])
    expect(sampled.at(-1)).toBe(points.at(-1))
  })

  it('leaves short ranges unchanged', () => {
    const points = makePoints(30)
    expect(downsampleHistory(points, 500)).toBe(points)
  })
})
