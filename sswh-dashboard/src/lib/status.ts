import { thresholds } from '../config/thresholds'

export type QualityMetric = 'ph' | 'tds' | 'turbidity'
export type QualityStatus = 'good' | 'warning' | 'bad' | 'unknown'
export type PhReaction = 'acidic' | 'neutral' | 'alkaline' | 'unknown'

export function classifyPhReaction(value: number | undefined): PhReaction {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'unknown'
  if (value < 7) return 'acidic'
  if (value > 7) return 'alkaline'
  return 'neutral'
}

export function classifyQuality(
  metric: QualityMetric,
  value: number | undefined,
): QualityStatus {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'unknown'

  if (metric === 'ph') {
    return value >= thresholds.ph.min && value <= thresholds.ph.max
      ? 'good'
      : 'bad'
  }
  if (metric === 'tds') {
    if (value <= thresholds.tds.goodMax) return 'good'
    if (value <= thresholds.tds.warningMax) return 'warning'
    return 'bad'
  }
  if (value <= thresholds.turbidity.goodMax) return 'good'
  if (value <= thresholds.turbidity.warningMax) return 'warning'
  return 'bad'
}

export function isDeviceOnline(
  timestamp: number | undefined,
  estimatedServerTime: number,
  onlineWindowMs: number,
): boolean {
  if (
    typeof timestamp !== 'number' ||
    !Number.isFinite(timestamp) ||
    !Number.isFinite(estimatedServerTime)
  ) {
    return false
  }
  const age = estimatedServerTime - timestamp
  return age < onlineWindowMs
}
