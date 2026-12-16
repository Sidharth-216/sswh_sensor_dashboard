import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { AuthContext } from '../auth/authContext'
import type { AuthContextValue } from '../auth/authContext'
import { mockSource } from '../data/mockSource'
import { AppRoutes } from '../routes'

function DirectControlNavigation() {
  const navigate = useNavigate()
  return (
    <button onClick={() => navigate('/control')} type="button">
      Go directly to control
    </button>
  )
}

function renderSignedInApp(initialEntry = '/dashboard') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <App />
      <DirectControlNavigation />
    </MemoryRouter>,
  )
}

async function signInViaUi(initialEntry = '/login') {
  const view = renderSignedInApp(initialEntry)
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: 'operator@sswh.example' },
  })
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'secret123' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  await screen.findByRole('heading', { name: 'Water system overview' })
  return view
}

function makeAuthWrapper(value: AuthContextValue) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  }
}

describe('landing, authentication, and protected dashboard routes', () => {
  beforeEach(() => {
    window.localStorage.clear()
    mockSource.trigger('reset')
  })
  afterEach(() => vi.restoreAllMocks())

  it('defaults to light mode and allows toggling to dark theme', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )

    expect(document.documentElement.dataset.theme).toBe('light')
    const toggle = screen.getByRole('button', { name: 'Switch to dark theme' })
    fireEvent.click(toggle)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(
      screen.getByRole('button', { name: 'Switch to light theme' }),
    ).toBeInTheDocument()
  })

  it('renders the public landing page first with logo, intro, Sign Up, and Login', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', {
        name: 'Smart Sustainable Water Harvestment',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByAltText('SSWH Research Innovation Private Limited logo'),
    ).toBeInTheDocument()
    expect(
      screen.getAllByRole('link', { name: /Sign Up/i })[0],
    ).toHaveAttribute('href', '/signup')
    expect(screen.getAllByRole('link', { name: /Login/i })[0]).toHaveAttribute(
      'href',
      '/login',
    )
    expect(
      screen.queryByRole('heading', { name: 'Water system overview' }),
    ).not.toBeInTheDocument()
  })

  it('blocks unauthenticated visitors from protected dashboard, history, device, and control routes', async () => {
    for (const path of ['/dashboard', '/history', '/device', '/control']) {
      const { unmount } = render(
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>,
      )

      expect(
        await screen.findByRole('heading', { name: 'Sign in' }),
      ).toBeVisible()
      expect(
        screen.queryByRole('heading', { name: 'Water system overview' }),
      ).not.toBeInTheDocument()
      unmount()
    }
  })

  it('allows signing up and redirects to the dashboard', async () => {
    render(
      <MemoryRouter initialEntries={['/signup']}>
        <App />
      </MemoryRouter>,
    )

    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Ada Lovelace' },
    })
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'ada@sswh.example' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'password123' },
    })
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'password123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(
      await screen.findByRole('heading', { name: 'Water system overview' }),
    ).toBeInTheDocument()
  })

  it('shows a validation alert when sign-up passwords do not match', async () => {
    render(
      <MemoryRouter initialEntries={['/signup']}>
        <App />
      </MemoryRouter>,
    )

    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Ada Lovelace' },
    })
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'ada@sswh.example' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'password123' },
    })
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'different123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Passwords do not match.',
    )
  })

  it('prevents authenticated users from returning to login or signup', async () => {
    const viewerAuth: AuthContextValue = {
      role: 'viewer',
      isAdmin: false,
      isLoading: false,
      authResolved: true,
      userId: 'viewer-1',
      isFirebaseAuth: false,
      userEmail: 'viewer@sswh.example',
      error: null,
      signIn: async () => undefined,
      signUp: async () => undefined,
      signOut: async () => undefined,
    }

    for (const path of ['/login', '/signup']) {
      const { unmount } = render(
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>,
        { wrapper: makeAuthWrapper(viewerAuth) },
      )

      expect(
        await screen.findByRole('heading', { name: 'Water system overview' }),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('heading', { name: 'Sign in' }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('heading', { name: 'Sign up' }),
      ).not.toBeInTheDocument()
      unmount()
    }
  })

  it('renders the dashboard route and main navigation after login', async () => {
    await signInViaUi()

    expect(
      screen.getByRole('heading', { name: 'Water system overview' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('navigation', { name: 'Main navigation' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'History' })).toHaveAttribute(
      'href',
      '/history',
    )
  })

  it('renders an empty first-reading state without an error alert', async () => {
    vi.spyOn(mockSource, 'subscribeLatest').mockImplementation((onValue) => {
      onValue(null)
      return () => undefined
    })

    const viewerAuth: AuthContextValue = {
      role: 'viewer',
      isAdmin: false,
      isLoading: false,
      authResolved: true,
      userId: 'viewer-1',
      isFirebaseAuth: false,
      userEmail: 'viewer@sswh.example',
      error: null,
      signIn: async () => undefined,
      signUp: async () => undefined,
      signOut: async () => undefined,
    }

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppRoutes />
      </MemoryRouter>,
      { wrapper: makeAuthWrapper(viewerAuth) },
    )

    expect(
      await screen.findByText("Waiting for the device's first reading"),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the control page and navigation only for mock admins', async () => {
    await signInViaUi()

    fireEvent.click(screen.getByText('Simulator controls'))
    fireEvent.change(screen.getByRole('combobox', { name: 'Mock user role' }), {
      target: { value: 'viewer' },
    })
    expect(
      screen.queryByRole('link', { name: 'Control' }),
    ).not.toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', { name: 'Go directly to control' }),
    )
    expect(
      screen.queryByRole('heading', { name: 'Device control' }),
    ).not.toBeInTheDocument()

    fireEvent.change(screen.getByRole('combobox', { name: 'Mock user role' }), {
      target: { value: 'admin' },
    })
    fireEvent.click(screen.getByRole('link', { name: 'Control' }))

    expect(
      await screen.findByRole('heading', { name: 'Device control' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'STOP ALL' })).toBeInTheDocument()
  })

  it('colors readings by metric and labels pH reaction separately from quality', async () => {
    await signInViaUi()

    const phCard = screen
      .getByRole('heading', { name: 'pH' })
      .closest('article')
    const tdsCard = screen
      .getByRole('heading', { name: 'TDS' })
      .closest('article')
    const turbidityCard = screen
      .getByRole('heading', { name: 'Turbidity' })
      .closest('article')

    expect(phCard).toHaveAttribute('data-tone', 'alkaline')
    expect(phCard).toHaveTextContent('Alkaline')
    expect(phCard).toHaveTextContent('Good')
    expect(tdsCard).toHaveAttribute('data-tone', 'tds')
    expect(turbidityCard).toHaveAttribute('data-tone', 'turbidity')
    expect(
      screen.getAllByText('Water temperature')[0].closest('[data-tone]'),
    ).toHaveAttribute('data-tone', 'water')
    expect(
      screen.getAllByText('Air temperature')[0].closest('[data-tone]'),
    ).toHaveAttribute('data-tone', 'air')
    expect(
      screen.getAllByText('Humidity')[0].closest('[data-tone]'),
    ).toHaveAttribute('data-tone', 'humidity')
    expect(screen.getByText('Flow 1').closest('article')).toHaveAttribute(
      'data-tone',
      'flow1',
    )
  })

  it('refreshes the current reading without resetting simulator state', async () => {
    await signInViaUi()

    fireEvent.click(screen.getByText('Simulator controls'))
    fireEvent.click(
      screen.getByRole('button', { name: 'Simulate pH sensor error' }),
    )
    const subscribeLatest = vi.spyOn(mockSource, 'subscribeLatest')

    fireEvent.click(
      screen.getByRole('button', { name: 'Refresh dashboard readings' }),
    )

    expect(subscribeLatest).toHaveBeenCalledTimes(1)
    expect(screen.getAllByText('Sensor error')).not.toHaveLength(0)
  })

  it('shows an explicit sensor error instead of its numeric value', async () => {
    await signInViaUi()

    fireEvent.click(screen.getByText('Simulator controls'))
    fireEvent.click(
      screen.getByRole('button', { name: 'Simulate pH sensor error' }),
    )

    expect(await screen.findAllByText('Sensor error')).not.toHaveLength(0)
    const phCard = screen
      .getByRole('heading', { name: 'pH' })
      .closest('article')
    expect(phCard?.textContent).not.toMatch(/\b7\.\d+\b/)
  })

  it('allows the dev panel to trigger safe state and device offline states', async () => {
    await signInViaUi()

    fireEvent.click(screen.getByText('Simulator controls'))
    fireEvent.click(screen.getByRole('button', { name: 'Activate safe state' }))
    expect(await screen.findByText('Safe state active')).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: 'Simulate offline for 30 seconds' }),
    )
    await waitFor(() => {
      expect(screen.getByText('Offline')).toBeInTheDocument()
    })
  })

  it('toggles 3.5s demo values, history, and control when clicking the top-right logo', async () => {
    await signInViaUi()

    expect(
      screen.queryByRole('link', { name: 'Control' }),
    ).not.toBeInTheDocument()

    const logoToggle = screen.getByRole('button', {
      name: 'Start live demo data',
    })
    fireEvent.click(logoToggle)

    expect(
      screen.getByRole('button', { name: 'Stop live demo data' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Live demo · 3.5s')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Control' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Control' }))
    expect(
      await screen.findByRole('heading', { name: 'Device control' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Stop live demo data' }))
    expect(
      screen.getByRole('button', { name: 'Start live demo data' }),
    ).toHaveAttribute('aria-pressed', 'false')
    expect(
      screen.queryByRole('heading', { name: 'Device control' }),
    ).not.toBeInTheDocument()
  })
})
