import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from './authContext'
import type { UserRole } from './authContext'

export function MockAuthProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<UserRole>('signed-out')
  const value = useMemo(
    () => ({
      role,
      setRole,
      isAdmin: role === 'admin',
      isLoading: false,
      authResolved: true,
      userId: null,
      isFirebaseAuth: false,
      userEmail: null,
      error: null,
      async signIn() {
        throw new Error(
          'Firebase sign-in is unavailable in mock mode. Change VITE_DATA_SOURCE to firebase to use accounts.',
        )
      },
      async signOut() {
        setRole('signed-out')
      },
    }),
    [role],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
