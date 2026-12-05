import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from './authContext'
import type { UserRole } from './authContext'

export function MockAuthProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<UserRole>('signed-out')
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [userName, setUserName] = useState<string | null>(null)

  const signIn = useCallback(async (email: string, password: string) => {
    const trimmedEmail = email.trim()
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      throw new Error('Please enter a valid email address.')
    }
    if (!password) {
      throw new Error('Please enter your password.')
    }
    setUserEmail(trimmedEmail)
    setRole('viewer')
  }, [])

  const signUp = useCallback(
    async (email: string, password: string, fullName?: string) => {
      const trimmedEmail = email.trim()
      if (!trimmedEmail || !trimmedEmail.includes('@')) {
        throw new Error('Please enter a valid email address.')
      }
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters long.')
      }
      setUserEmail(trimmedEmail)
      setUserName(fullName?.trim() || null)
      setRole('viewer')
    },
    [],
  )

  const signOut = useCallback(async () => {
    setRole('signed-out')
    setUserEmail(null)
    setUserName(null)
  }, [])

  const value = useMemo(
    () => ({
      role,
      setRole,
      isAdmin: role === 'admin',
      isLoading: false,
      authResolved: true,
      userId: role === 'signed-out' ? null : 'mock-user',
      isFirebaseAuth: false,
      userEmail,
      userName,
      error: null,
      signIn,
      signUp,
      signOut,
    }),
    [role, signIn, signOut, signUp, userEmail, userName],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
