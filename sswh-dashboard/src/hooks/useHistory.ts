import { useEffect, useState } from 'react'
import { useMockAuth } from '../auth/useMockAuth'
import { MAX_CHART_POINTS } from '../config/constants'
import { useActiveTelemetrySource } from '../data/DemoModeContext'
import { downsampleHistory } from '../lib/history'
import type { HistoryPoint, HistoryRangeHours } from '../types/telemetry'

export function useHistory(rangeHours: HistoryRangeHours, refreshKey = 0) {
  const { isFirebaseAuth, authResolved, userId, role } = useMockAuth()
  const { source, isDemoActive } = useActiveTelemetrySource()
  const effectiveFirebase = isFirebaseAuth && !isDemoActive
  const canQuery = !effectiveFirebase || (authResolved && userId !== null)
  const requestKey = `${rangeHours}:${refreshKey}:${userId ?? role}:${isDemoActive ? 'demo' : 'live'}`
  const [result, setResult] = useState<{
    key: string
    points: HistoryPoint[]
    error: Error | null
  }>({ key: '', points: [], error: null })

  useEffect(() => {
    if (!canQuery) return
    let active = true
    const endTs = Date.now()
    void source
      .queryHistory(endTs - rangeHours * 60 * 60 * 1000, endTs)
      .then((points) => {
        if (active) {
          setResult({ key: requestKey, points, error: null })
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
  }, [canQuery, rangeHours, refreshKey, requestKey, source])

  const current = result.key === requestKey
  const authError =
    effectiveFirebase && authResolved && !userId
      ? new Error('Sign in to load device history.')
      : null
  return {
    points: current ? result.points : [],
    chartPoints: downsampleHistory(
      current ? result.points : [],
      MAX_CHART_POINTS,
    ),
    loading: !authResolved && effectiveFirebase ? true : !authError && !current,
    error: authError ?? (current ? result.error : null),
  }
}
