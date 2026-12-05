import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { mockSource } from '../data/mockSource'

function DirectControlNavigation() {
  const navigate = useNavigate()
  return (
    <button onClick={() => navigate('/control')} type="button">
      Go directly to control
    </button>
  )
}

describe('app routes', () => {
  beforeEach(() => mockSource.trigger('reset'))
  afterEach(() => vi.restoreAllMocks())

  it('renders the dashboard route and main navigation', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', { name: 'Water system overview' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('navigation', { name: 'Main navigation' }),
    ).toBeInTheDocument()
  })

  it('renders an empty first-reading state without an error alert', async () => {
    vi.spyOn(mockSource, 'subscribeLatest').mockImplementation((onValue) => {
      onValue(null)
      return () => undefined
    })

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )

    expect(
      await screen.findByText("Waiting for the device's first reading"),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('links to the history route', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: 'History' })).toHaveAttribute(
      'href',
      '/history',
    )
  })

  it('shows the control page and navigation only for mock admins', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
        <DirectControlNavigation />
      </MemoryRouter>,
    )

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

  it('redirects signed-out users away from the control route', async () => {
    render(
      <MemoryRouter initialEntries={['/control']}>
        <App />
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', { name: 'Sign in' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('heading', { name: 'Device control' }),
    ).not.toBeInTheDocument()
  })

  it('colors readings by metric and labels pH reaction separately from quality', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )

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

  it('refreshes the current reading without resetting simulator state', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )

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
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )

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
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )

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
})
