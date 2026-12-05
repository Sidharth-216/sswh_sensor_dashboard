import { useEffect, useState } from 'react'
import { useMockAuth } from '../auth/useMockAuth'
import { telemetrySource } from '../data'
import { useSourceSubscription } from './useSourceSubscription'

export function useServerClock() {
  const { isFirebaseAuth, authResolved, userId, role } = useMockAuth()
  const canSubscribe = !isFirebaseAuth || (authResolved && userId !== null)
  const subscriptionKey = `${userId ?? role}:${isFirebaseAuth ? 'firebase' : 'mock'}`
  const [localTime, setLocalTime] = useState(() => Date.now())
  const [offset, setOffset] = useState(0)

  useSourceSubscription<number>({
    enabled: canSubscribe,
    subscriptionKey,
    subscribe: (onValue, onError) =>
      telemetrySource.subscribeServerTimeOffset(onValue, onError),
    onValue: setOffset,
    onError: () => setOffset(0),
  })

  useEffect(() => {
    const timer = setInterval(() => setLocalTime(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  return localTime + offset
}
