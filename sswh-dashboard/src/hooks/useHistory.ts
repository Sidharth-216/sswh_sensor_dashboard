import { useEffect, useState } from 'react'
import { useMockAuth } from '../auth/useMockAuth'
import { MAX_CHART_POINTS } from '../config/constants'
import { telemetrySource } from '../data'
import { downsampleHistory } from '../lib/history'
import type { HistoryPoint, HistoryRangeHours } from '../types/telemetry'

export function useHistory(rangeHours: HistoryRangeHours, refreshKey = 0) {
  const { isFirebaseAuth, authResolved, userId, role } = useMockAuth()
  const canQuery = !isFirebaseAuth || (authResolved && userId !== null)
  const requestKey = `${rangeHours}:${refreshKey}:${userId ?? role}`
  const [result, setResult] = useState<{
    key: string
    points: HistoryPoint[]
    error: Error | null
  }>({ key: '', points: [], error: null })

  useEffect(() => {
    if (!canQuery) return
    let active = true
    const endTs = Date.now()
    void telemetrySource
      .queryHistory(endTs - rangeHours * 60 * 60 * 1000, endTs)
      .then((result) => {
        if (active) {
          setResult({ key: requestKey, points: result, error: null })
        }
      })
      .catch((queryError: unknown) => {
        if (active) {
          setResult({
            key: requestKey,
            points: [],
            error:
              queryError instanceof Error
                ? queryError
                : new Error('Unable to load history.'),
          })
        }
      })
    return () => {
      active = false
    }
  }, [canQuery, rangeHours, refreshKey, requestKey])

  const current = result.key === requestKey
  const authError =
    isFirebaseAuth && authResolved && !userId
      ? new Error('Sign in to load device history.')
      : null
  return {
    points: current ? result.points : [],
    chartPoints: downsampleHistory(
      current ? result.points : [],
      MAX_CHART_POINTS,
    ),
    loading: !authResolved && isFirebaseAuth ? true : !authError && !current,
    error: authError ?? (current ? result.error : null),
  }
}
