import { describe, expect, it } from 'vitest'
import { formatAge, formatNumber, formatUptime } from './format'

describe('format helpers', () => {
  it('handles missing and non-finite numeric fields', () => {
    expect(formatNumber(undefined)).toBe('—')
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe('—')
    expect(formatNumber(undefined, 1, 'Not reported')).toBe('Not reported')
  })

  it('formats age and uptime without throwing on missing values', () => {
    expect(formatAge(undefined, 1_000_000)).toBe('Waiting for first reading')
    expect(formatAge(940_000, 1_000_000)).toBe('1m ago')
    expect(formatUptime(undefined)).toBe('—')
    expect(formatUptime(90_061)).toBe('1d 1h')
  })
})
