import { Navigate } from 'react-router-dom'
import { useMockAuth } from './useMockAuth'
import type { ReactNode } from 'react'

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { role, isLoading } = useMockAuth()

  if (isLoading) {
    return <p role="status">Checking account access…</p>
  }
  if (role !== 'signed-out') {
    return <Navigate replace to="/dashboard" />
  }
  return children
}
