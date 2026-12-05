import { renderHook } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/authContext'
import type { AuthContextValue } from '../auth/authContext'
import { mockSource } from '../data/mockSource'
import { useLatest } from './useLatest'

function authValue(userId: string | null): AuthContextValue {
  return {
    role: userId ? 'viewer' : 'signed-out',
    isAdmin: false,
    isLoading: false,
    authResolved: true,
    userId,
    isFirebaseAuth: true,
    userEmail: userId ? 'viewer@example.test' : null,
    error: null,
    signIn: async () => undefined,
    signUp: async () => undefined,
    signOut: async () => undefined,
  }
}

describe('Firebase telemetry auth gate', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('starts the latest subscription only after auth resolves to a signed-in user', () => {
    let currentAuth = authValue(null)
    const wrapper = ({ children }: PropsWithChildren) => (
      <AuthContext.Provider value={currentAuth}>
        {children}
      </AuthContext.Provider>
    )
    const subscribe = vi.spyOn(mockSource, 'subscribeLatest')
    const { rerender, unmount } = renderHook(() => useLatest(), { wrapper })

    expect(subscribe).not.toHaveBeenCalled()
    currentAuth = authValue('firebase-uid')
    rerender()
    expect(subscribe).toHaveBeenCalledTimes(1)

    unmount()
  })

  it('does not start a subscription before Firebase auth has resolved', () => {
    const currentAuth: AuthContextValue = {
      ...authValue('firebase-uid'),
      authResolved: false,
      isLoading: true,
    }
    const wrapper = ({ children }: PropsWithChildren) => (
      <AuthContext.Provider value={currentAuth}>
        {children}
      </AuthContext.Provider>
    )
    const subscribe = vi.spyOn(mockSource, 'subscribeLatest')

    renderHook(() => useLatest(), { wrapper })

    expect(subscribe).not.toHaveBeenCalled()
  })
})
