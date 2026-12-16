import { useCallback, useState } from 'react'
import { useMockAuth } from '../auth/useMockAuth'
import { useActiveTelemetrySource } from '../data/DemoModeContext'
import type { PartialLatestTelemetry } from '../types/telemetry'
import { useSourceSubscription } from './useSourceSubscription'

export function useLatest() {
  const { isFirebaseAuth, authResolved, userId, role } = useMockAuth()
  const { source, isDemoActive } = useActiveTelemetrySource()
  const effectiveFirebase = isFirebaseAuth && !isDemoActive
  const canSubscribe = !effectiveFirebase || (authResolved && userId !== null)
  const subscriptionKey = `${userId ?? role}:${isDemoActive ? 'demo' : isFirebaseAuth ? 'firebase' : 'mock'}`
  const [result, setResult] = useState<{
    key: string
    latest: PartialLatestTelemetry | null
    error: Error | null
    received: boolean
  }>({ key: '', latest: null, error: null, received: false })
  const [refreshKey, setRefreshKey] = useState(0)
  const [refreshing, setRefreshing] = useState(false)

  const key = `${subscriptionKey}:${refreshKey}`
  useSourceSubscription<PartialLatestTelemetry | null>({
    enabled: canSubscribe,
    subscriptionKey: key,
    subscribe: (onValue, onError) => source.subscribeLatest(onValue, onError),
    onValue(value) {
      setResult({ key, latest: value, error: null, received: true })
      setRefreshing(false)
    },
    onError(subscriptionError) {
      setResult((current) => ({
        key,
        latest: current.key === key ? current.latest : null,
        error: subscriptionError,
        received: current.key === key && current.received,
      }))
      setRefreshing(false)
    },
  })

  const refresh = useCallback(() => {
    setRefreshing(true)
    setRefreshKey((key) => key + 1)
  }, [])
  const current = result.key === key
  const authError =
    effectiveFirebase && authResolved && !userId
      ? new Error('Sign in to load device readings.')
      : null

  return {
    latest: current ? result.latest : null,
    error: authError ?? (current ? result.error : null),
    loading:
      (effectiveFirebase && !authResolved) ||
      (!authError && (!current || (!result.received && result.error === null))),
    refreshing,
    refresh,
  }
}
