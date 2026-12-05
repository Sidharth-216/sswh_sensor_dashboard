import { MAX_CHART_POINTS } from '../config/constants'
import type { HistoryPoint } from '../types/telemetry'

export function downsampleHistory(
  points: HistoryPoint[],
  maxPoints = MAX_CHART_POINTS,
): HistoryPoint[] {
  if (maxPoints < 2) return points.length > 0 ? [points[0]] : []
  if (points.length <= maxPoints) return points

  const lastIndex = points.length - 1
  return Array.from({ length: maxPoints }, (_, index) => {
    const sourceIndex = Math.round((index * lastIndex) / (maxPoints - 1))
    return points[sourceIndex]
  })
}
