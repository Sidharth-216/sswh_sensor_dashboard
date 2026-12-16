import { useEffect, useState } from 'react'
import { useMockAuth } from '../auth/useMockAuth'
import { useActiveTelemetrySource } from '../data/DemoModeContext'
import { useSourceSubscription } from './useSourceSubscription'

export function useServerClock() {
  const { isFirebaseAuth, authResolved, userId, role } = useMockAuth()
  const { source, isDemoActive } = useActiveTelemetrySource()
  const effectiveFirebase = isFirebaseAuth && !isDemoActive
  const canSubscribe = !effectiveFirebase || (authResolved && userId !== null)
  const subscriptionKey = `${userId ?? role}:${isDemoActive ? 'demo' : isFirebaseAuth ? 'firebase' : 'mock'}`
  const [localTime, setLocalTime] = useState(() => Date.now())
  const [offset, setOffset] = useState(0)

  useSourceSubscription<number>({
    enabled: canSubscribe,
    subscriptionKey,
    subscribe: (onValue, onError) =>
      source.subscribeServerTimeOffset(onValue, onError),
    onValue: setOffset,
    onError: () => setOffset(0),
  })

  useEffect(() => {
    const timer = setInterval(() => setLocalTime(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  return localTime + offset
}
