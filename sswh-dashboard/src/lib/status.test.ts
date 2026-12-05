import { describe, expect, it } from 'vitest'
import { classifyPhReaction, classifyQuality, isDeviceOnline } from './status'

describe('classifyPhReaction', () => {
  it('distinguishes acidic, neutral, alkaline, and unknown readings', () => {
    expect(classifyPhReaction(6.99)).toBe('acidic')
    expect(classifyPhReaction(7)).toBe('neutral')
    expect(classifyPhReaction(7.01)).toBe('alkaline')
    expect(classifyPhReaction(undefined)).toBe('unknown')
  })
})

describe('classifyQuality', () => {
  it('classifies inclusive pH and quality limits', () => {
    expect(classifyQuality('ph', 6.5)).toBe('good')
    expect(classifyQuality('ph', 8.5)).toBe('good')
    expect(classifyQuality('ph', 8.51)).toBe('bad')
    expect(classifyQuality('tds', 500)).toBe('good')
    expect(classifyQuality('tds', 501)).toBe('warning')
    expect(classifyQuality('tds', 2000)).toBe('warning')
    expect(classifyQuality('tds', 2001)).toBe('bad')
    expect(classifyQuality('turbidity', 1)).toBe('good')
    expect(classifyQuality('turbidity', 5)).toBe('warning')
    expect(classifyQuality('turbidity', 5.1)).toBe('bad')
  })

  it('does not classify missing or non-finite readings', () => {
    expect(classifyQuality('ph', undefined)).toBe('unknown')
    expect(classifyQuality('tds', Number.NaN)).toBe('unknown')
  })
})

describe('isDeviceOnline', () => {
  const now = 1_000_000
  const windowMs = 20_000

  it('uses the strict 20-second freshness window', () => {
    expect(isDeviceOnline(now - 19_999, now, windowMs)).toBe(true)
    expect(isDeviceOnline(now - 20_000, now, windowMs)).toBe(false)
  })

  it('treats missing and invalid timestamps as offline', () => {
    expect(isDeviceOnline(undefined, now, windowMs)).toBe(false)
    expect(isDeviceOnline(Number.NaN, now, windowMs)).toBe(false)
    expect(isDeviceOnline(now + 1, now, windowMs)).toBe(true)
  })
})
