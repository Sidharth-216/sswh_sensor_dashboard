import { describe, expect, it } from 'vitest'
import type { HistoryPoint } from '../types/telemetry'
import { HISTORY_CSV_COLUMNS, historyToCsv } from './csv'

const point: HistoryPoint = {
  ts: 1_796_316_641_000,
  ph: 7.12,
  tds: 214,
  turbidity: 0.8,
  levelPct: 64.5,
  waterTempC: 27.4,
  airTempC: 29.1,
  humidity: 58.3,
  flow1Lpm: 2.4,
  flow2Lpm: 0,
  flow3Lpm: 0,
}

describe('historyToCsv', () => {
  it('exports the contract columns in order with epoch timestamps', () => {
    const csv = historyToCsv([point])
    const [header, row] = csv.split('\r\n')

    expect(header.split(',')).toEqual(HISTORY_CSV_COLUMNS)
    expect(row.split(',')).toEqual([
      String(point.ts),
      String(point.ph),
      String(point.tds),
      String(point.turbidity),
      String(point.levelPct),
      String(point.waterTempC),
      String(point.airTempC),
      String(point.humidity),
      String(point.flow1Lpm),
      String(point.flow2Lpm),
      String(point.flow3Lpm),
    ])
  })
})
