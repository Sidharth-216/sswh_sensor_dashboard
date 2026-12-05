import { useContext } from 'react'
import { AuthContext } from './authContext'

export function useMockAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useMockAuth must be used within an AuthProvider.')
  }
  return context
}
