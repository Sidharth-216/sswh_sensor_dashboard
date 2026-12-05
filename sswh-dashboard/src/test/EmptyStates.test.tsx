import { render, screen } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/authContext'
import type { AuthContextValue } from '../auth/authContext'
import { mockSource } from '../data/mockSource'
import { Control } from '../pages/Control'
import { History } from '../pages/History'
import type { DeviceCommands } from '../types/telemetry'

function authProvider(value: AuthContextValue) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  }
}

const adminAuth: AuthContextValue = {
  role: 'admin',
  isAdmin: true,
  isLoading: false,
  authResolved: true,
  userId: 'mock-admin',
  isFirebaseAuth: false,
  userEmail: null,
  error: null,
  signIn: async () => undefined,
  signUp: async () => undefined,
  signOut: async () => undefined,
}

const emptyCommands: DeviceCommands = {
  mode: 'AUTO',
  pump1: false,
  pump2: false,
  pump3: false,
  valve1: false,
  valve2: false,
  valve3: false,
  sensorsEnabled: {
    ph: true,
    tds: true,
    turb: true,
    level: true,
    waterTemp: true,
    dht: true,
  },
  resetFlow1: 0,
  resetFlow2: 0,
  resetFlow3: 0,
  ackFault: 0,
  seq: 0,
  ts: 0,
  updatedBy: '',
}

describe('normal empty states', () => {
  beforeEach(() => mockSource.trigger('reset'))

  it('renders control defaults and a no-acknowledgement state without errors', async () => {
    vi.spyOn(mockSource, 'subscribeCommands').mockImplementation((onValue) => {
      onValue(emptyCommands)
      return () => undefined
    })
    vi.spyOn(mockSource, 'subscribeAck').mockImplementation((onValue) => {
      onValue(null)
      return () => undefined
    })

    render(
      <MemoryRouter initialEntries={['/control']}>
        <Control />
      </MemoryRouter>,
      { wrapper: authProvider(adminAuth) },
    )

    expect(await screen.findAllByText('No acknowledgement yet')).toHaveLength(6)
    expect(screen.getByRole('region', { name: 'Mode' })).toHaveTextContent(
      'AUTO',
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('renders empty history without error styling', async () => {
    vi.spyOn(mockSource, 'queryHistory').mockResolvedValue([])

    render(<History />, { wrapper: authProvider(adminAuth) })

    expect(
      await screen.findByRole('heading', { name: 'No history in this range' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
