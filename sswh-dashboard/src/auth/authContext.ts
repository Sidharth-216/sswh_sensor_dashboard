import { createContext } from 'react'
import type { Dispatch, SetStateAction } from 'react'

export type UserRole = 'signed-out' | 'viewer' | 'admin'

export interface AuthContextValue {
  role: UserRole
  isAdmin: boolean
  isLoading: boolean
  authResolved: boolean
  userId: string | null
  isFirebaseAuth: boolean
  userEmail: string | null
  userName?: string | null
  error: Error | null
  setRole?: Dispatch<SetStateAction<UserRole>>
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, fullName?: string) => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
