import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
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
  displayName: string | null
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error))
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-credential':
    'Invalid email or password. Please check your credentials and try again.',
  'auth/wrong-password':
    'Invalid email or password. Please check your credentials and try again.',
  'auth/user-not-found':
    'Invalid email or password. Please check your credentials and try again.',
  'auth/email-already-in-use':
    'An account with this email already exists. Please log in instead.',
  'auth/weak-password': 'Password must be at least 6 characters long.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/too-many-requests':
    'Too many sign-in attempts. Please wait a moment and try again.',
  'auth/network-request-failed':
    'Network error while contacting authentication. Please check your connection.',
  'auth/operation-not-allowed':
    'Email and password authentication is not enabled for this project.',
}

function formatFirebaseAuthError(error: unknown, fallback: string): Error {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String((error as { code: unknown }).code)
    const mapped = AUTH_ERROR_MESSAGES[code]
    if (mapped) return new Error(mapped)
  }
  return error instanceof Error ? error : new Error(fallback)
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

            setUser({
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              displayName: firebaseUser.displayName,
            })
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
    try {
      const { auth } = getFirebaseServices()
      await signInWithEmailAndPassword(auth, email.trim(), password)
    } catch (signInError) {
      throw formatFirebaseAuthError(
        signInError,
        'Unable to sign in. Please try again.',
      )
    }
  }, [])

  const signUp = useCallback(
    async (email: string, password: string, fullName?: string) => {
      setError(null)
      try {
        const { auth } = getFirebaseServices()
        const credential = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password,
        )
        const trimmedName = fullName?.trim()
        if (trimmedName) {
          await updateProfile(credential.user, { displayName: trimmedName })
          setUser((current) =>
            current
              ? { ...current, displayName: trimmedName }
              : {
                  uid: credential.user.uid,
                  email: credential.user.email,
                  displayName: trimmedName,
                },
          )
        }
      } catch (signUpError) {
        throw formatFirebaseAuthError(
          signUpError,
          'Unable to create your account. Please try again.',
        )
      }
    },
    [],
  )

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
      userName: user?.displayName ?? null,
      error,
      signIn,
      signUp,
      signOut: signOutUser,
    }),
    [authResolved, error, isLoading, role, signIn, signOutUser, signUp, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
