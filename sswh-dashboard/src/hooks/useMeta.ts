import { useState } from 'react'
import { useMockAuth } from '../auth/useMockAuth'
import { useActiveTelemetrySource } from '../data/DemoModeContext'
import type { DeviceMeta } from '../types/telemetry'
import { useSourceSubscription } from './useSourceSubscription'

export function useMeta() {
  const { isFirebaseAuth, authResolved, userId, role } = useMockAuth()
  const { source, isDemoActive } = useActiveTelemetrySource()
  const effectiveFirebase = isFirebaseAuth && !isDemoActive
  const canSubscribe = !effectiveFirebase || (authResolved && userId !== null)
  const subscriptionKey = `${userId ?? role}:${isDemoActive ? 'demo' : isFirebaseAuth ? 'firebase' : 'mock'}`
  const [result, setResult] = useState<{
    key: string
    meta: DeviceMeta | null
    error: Error | null
    received: boolean
  }>({ key: '', meta: null, error: null, received: false })

  useSourceSubscription<DeviceMeta | null>({
    enabled: canSubscribe,
    subscriptionKey,
    subscribe: (onValue, onError) => source.subscribeMeta(onValue, onError),
    onValue(meta) {
      setResult({ key: subscriptionKey, meta, error: null, received: true })
    },
    onError(error) {
      setResult((current) => ({
        key: subscriptionKey,
        meta: current.key === subscriptionKey ? current.meta : null,
        error,
        received: current.key === subscriptionKey && current.received,
      }))
    },
  })

  const current = result.key === subscriptionKey
  const authError =
    effectiveFirebase && authResolved && !userId
      ? new Error('Sign in to load device metadata.')
      : null
  const meta = current ? result.meta : null
  const error = authError ?? (current ? result.error : null)
  return {
    meta,
    error,
    loading:
      (effectiveFirebase && !authResolved) ||
      (!authError && (!current || (!result.received && result.error === null))),
  }
}
