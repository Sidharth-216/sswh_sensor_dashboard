import { Navigate, useLocation } from 'react-router-dom'
import { useDemoMode } from '../data/DemoModeContext'
import { useMockAuth } from './useMockAuth'
import type { ReactNode } from 'react'

export function ProtectedRoute({
  children,
  requiredRole = 'viewer',
}: {
  children: ReactNode
  requiredRole?: 'viewer' | 'admin'
}) {
  const { role, isLoading } = useMockAuth()
  const { isDemoActive } = useDemoMode()
  const location = useLocation()

  if (isLoading) {
    return <p role="status">Checking account access…</p>
  }
  if (role === 'signed-out') {
    return <Navigate replace state={{ from: location }} to="/login" />
  }
  if (requiredRole === 'admin' && role !== 'admin' && !isDemoActive) {
    return <Navigate replace to="/dashboard" />
  }
  return children
}
