import { useEffect, useRef } from 'react'
import type { DataErrorHandler, Unsubscribe } from '../data/source'

interface SourceSubscriptionOptions<T> {
  enabled: boolean
  subscriptionKey: string
  subscribe: (
    onValue: (value: T) => void,
    onError: DataErrorHandler,
  ) => Unsubscribe
  onValue: (value: T) => void
  onError: DataErrorHandler
}

function isPermissionError(error: Error) {
  const message = `${'code' in error ? String(error.code) : ''} ${error.message}`
  return /permission[\s_-]*denied/i.test(message)
}

export function useSourceSubscription<T>({
  enabled,
  subscriptionKey,
  subscribe,
  onValue,
  onError,
}: SourceSubscriptionOptions<T>) {
  const subscribeRef = useRef(subscribe)
  const onValueRef = useRef(onValue)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    subscribeRef.current = subscribe
    onValueRef.current = onValue
    onErrorRef.current = onError
  })

  useEffect(() => {
    if (!enabled) return

    let active = true
    let retryCount = 0
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let unsubscribe: Unsubscribe = () => undefined

    const connect = () => {
      if (!active) return
      unsubscribe()
      try {
        unsubscribe = subscribeRef.current(
          (value) => {
            retryCount = 0
            onValueRef.current(value)
          },
          (error) => {
            onErrorRef.current(error)
            if (!isPermissionError(error)) return

            unsubscribe()
            const delay = Math.min(1_000 * 2 ** retryCount, 30_000)
            retryCount += 1
            retryTimer = setTimeout(connect, delay)
          },
        )
      } catch (error) {
        const normalized =
          error instanceof Error ? error : new Error(String(error))
        onErrorRef.current(normalized)
        if (!isPermissionError(normalized)) return
        const delay = Math.min(1_000 * 2 ** retryCount, 30_000)
        retryCount += 1
        retryTimer = setTimeout(connect, delay)
      }
    }

    connect()
    return () => {
      active = false
      if (retryTimer !== undefined) clearTimeout(retryTimer)
      unsubscribe()
    }
  }, [enabled, subscriptionKey])
}
