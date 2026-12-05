import { Navigate } from 'react-router-dom'
import { useMockAuth } from './useMockAuth'
import type { ReactNode } from 'react'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { role, isLoading } = useMockAuth()
  if (isLoading) return <p role="status">Checking account access…</p>
  if (role === 'admin') return children
  return <Navigate replace to={role === 'signed-out' ? '/login' : '/'} />
}
