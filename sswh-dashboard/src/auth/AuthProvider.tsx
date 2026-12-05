import type { ReactNode } from 'react'
import { IS_MOCK_SOURCE } from '../data'
import { FirebaseAuthProvider } from './FirebaseAuthProvider'
import { MockAuthProvider } from './MockAuthProvider'

export function AuthProvider({ children }: { children: ReactNode }) {
  return IS_MOCK_SOURCE ? (
    <MockAuthProvider>{children}</MockAuthProvider>
  ) : (
    <FirebaseAuthProvider>{children}</FirebaseAuthProvider>
  )
}
