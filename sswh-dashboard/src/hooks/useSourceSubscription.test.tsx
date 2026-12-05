import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useSourceSubscription } from './useSourceSubscription'

describe('useSourceSubscription', () => {
  it('does not subscribe until enabled, then subscribes once enabled', () => {
    const subscribe = vi.fn(() => () => undefined)
    const { rerender } = renderHook(
      ({ enabled }) =>
        useSourceSubscription({
          enabled,
          subscriptionKey: 'user-1',
          subscribe,
          onValue: vi.fn(),
          onError: vi.fn(),
        }),
      { initialProps: { enabled: false } },
    )

    expect(subscribe).not.toHaveBeenCalled()
    rerender({ enabled: true })
    expect(subscribe).toHaveBeenCalledTimes(1)
  })

  it('re-subscribes after a permission error with a bounded delay', () => {
    vi.useFakeTimers()
    let reportError: ((error: Error) => void) | undefined
    const unsubscribe = vi.fn()
    const subscribe = vi.fn(
      (_onValue: (value: string) => void, onError: (error: Error) => void) => {
        reportError = onError
        return unsubscribe
      },
    )

    const { unmount } = renderHook(() =>
      useSourceSubscription({
        enabled: true,
        subscriptionKey: 'user-1',
        subscribe,
        onValue: vi.fn(),
        onError: vi.fn(),
      }),
    )

    expect(subscribe).toHaveBeenCalledTimes(1)
    act(() => reportError?.(new Error('permission_denied')))
    expect(unsubscribe).toHaveBeenCalledTimes(1)
    act(() => vi.advanceTimersByTime(999))
    expect(subscribe).toHaveBeenCalledTimes(1)
    act(() => vi.advanceTimersByTime(1))
    expect(subscribe).toHaveBeenCalledTimes(2)

    unmount()
    vi.useRealTimers()
  })
})
