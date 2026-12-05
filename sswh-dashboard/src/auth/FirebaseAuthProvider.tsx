import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth'
import { onValue, ref } from 'firebase/database'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from './authContext'
import type { UserRole } from './authContext'
import { getFirebaseServices } from '../data/firebaseClient'

interface SignedInUser {
  uid: string
  email: string | null
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error))
}

export function FirebaseAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SignedInUser | null>(null)
  const [role, setRole] = useState<UserRole>('signed-out')
  const [isLoading, setIsLoading] = useState(true)
  const [authResolved, setAuthResolved] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    let active = true
    let unsubscribeRole: () => void = () => {}
    let unsubscribeAuth: () => void = () => {}
    void Promise.resolve()
      .then(() => {
        if (!active) return
        const { auth, db } = getFirebaseServices()
        unsubscribeAuth = onAuthStateChanged(
          auth,
          (firebaseUser) => {
            unsubscribeRole()
            setAuthResolved(true)
            setError(null)
            if (!firebaseUser) {
              setUser(null)
              setRole('signed-out')
              setIsLoading(false)
              return
            }

            setUser({ uid: firebaseUser.uid, email: firebaseUser.email })
            setRole('viewer')
            setIsLoading(true)
            unsubscribeRole = onValue(
              ref(db, `users/${firebaseUser.uid}/role`),
              (snapshot) => {
                const value: unknown = snapshot.val()
                setRole(value === 'admin' ? 'admin' : 'viewer')
                setError(null)
                setIsLoading(false)
              },
              (subscriptionError) => {
                setRole('viewer')
                setError(toError(subscriptionError))
                setIsLoading(false)
              },
            )
          },
          (authError) => {
            setAuthResolved(true)
            setError(toError(authError))
            setIsLoading(false)
          },
        )
      })
      .catch((configurationError: unknown) => {
        if (!active) return
        setAuthResolved(true)
        setError(toError(configurationError))
        setIsLoading(false)
      })

    return () => {
      active = false
      unsubscribeRole()
      unsubscribeAuth()
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    setError(null)
    const { auth } = getFirebaseServices()
    await signInWithEmailAndPassword(auth, email, password)
  }, [])

  const signOutUser = useCallback(async () => {
    const { auth } = getFirebaseServices()
    await signOut(auth)
  }, [])

  const value = useMemo(
    () => ({
      role,
      isAdmin: role === 'admin',
      isLoading,
      authResolved,
      userId: user?.uid ?? null,
      isFirebaseAuth: true,
      userEmail: user?.email ?? null,
      error,
      signIn,
      signOut: signOutUser,
    }),
    [authResolved, error, isLoading, role, signIn, signOutUser, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
