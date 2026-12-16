import {
  AlertCircle,
  Download,
  History as HistoryIcon,
  RotateCw,
} from 'lucide-react'
import { useState } from 'react'
import { IS_MOCK_SOURCE } from '../data'
import { useDemoMode } from '../data/DemoModeContext'
import {
  HistoryChart,
  type ChartSeries,
} from '../components/charts/HistoryChart'
import { useHistory } from '../hooks/useHistory'
import { downloadHistoryCsv } from '../lib/csv'
import type { HistoryRangeHours } from '../types/telemetry'
import styles from './History.module.css'

const ranges: HistoryRangeHours[] = [1, 6, 24]

const series = {
  ph: [{ key: 'ph', label: 'pH', color: 'var(--fp-chart-ph)' }],
  tds: [{ key: 'tds', label: 'TDS', color: 'var(--fp-chart-tds)' }],
  turbidity: [
    {
      key: 'turbidity',
      label: 'Turbidity',
      color: 'var(--fp-chart-turbidity)',
    },
  ],
  level: [
    { key: 'levelPct', label: 'Tank level', color: 'var(--fp-chart-level)' },
  ],
  temperature: [
    {
      key: 'waterTempC',
      label: 'Water temperature',
      color: 'var(--fp-chart-water)',
    },
    {
      key: 'airTempC',
      label: 'Air temperature',
      color: 'var(--fp-chart-air)',
    },
  ],
  humidity: [
    {
      key: 'humidity',
      label: 'Humidity',
      color: 'var(--fp-chart-humidity)',
    },
  ],
  flow: [
    {
      key: 'flow1Lpm',
      label: 'Flow 1 · inlet',
      color: 'var(--fp-chart-flow1)',
    },
    {
      key: 'flow2Lpm',
      label: 'Flow 2 · used water',
      color: 'var(--fp-chart-flow2)',
    },
    {
      key: 'flow3Lpm',
      label: 'Flow 3 · reuse output',
      color: 'var(--fp-chart-flow3)',
    },
  ],
} satisfies Record<string, ChartSeries[]>

export function History() {
  const { isDemoActive } = useDemoMode()
  const [rangeHours, setRangeHours] = useState<HistoryRangeHours>(6)
  const [retryToken, setRetryToken] = useState(0)
  const { points, chartPoints, loading, error } = useHistory(
    rangeHours,
    retryToken,
  )

  return (
    <div className={styles['fp-history-page']}>
      <header className={styles['fp-history-heading']}>
        <div>
          <p className={styles['fp-eyebrow']}>Explore readings over time</p>
          <h1>History</h1>
          <p className={styles['fp-history-intro']}>
            Review water quality, tank level, climate, and flow in one place.
          </p>
        </div>
        <button
          className={styles['fp-export-button']}
          disabled={points.length === 0 || loading}
          onClick={() =>
            downloadHistoryCsv(points, `sswh-history-${rangeHours}h.csv`)
          }
          type="button"
        >
          <Download aria-hidden="true" size={16} />
          Download CSV
        </button>
      </header>

      <section
        className={styles['fp-range-toolbar']}
        aria-label="History range"
      >
        <div
          className={styles['fp-range-options']}
          role="group"
          aria-label="Choose a time range"
        >
          {ranges.map((range) => (
            <button
              aria-pressed={rangeHours === range}
              className={
                rangeHours === range
                  ? styles['fp-range-active']
                  : styles['fp-range-option']
              }
              key={range}
              onClick={() => setRangeHours(range)}
              type="button"
            >
              {range} h
            </button>
          ))}
        </div>
        <span className={styles['fp-range-detail']}>
          <HistoryIcon aria-hidden="true" size={14} />
          {loading
            ? 'Loading samples…'
            : `${points.length.toLocaleString()} samples · 60-second history`}
        </span>
      </section>

      <div className={styles['fp-history-note']} role="note">
        {isDemoActive
          ? 'Live demo simulation data (updates every 3.5s on dashboard). '
          : IS_MOCK_SOURCE
            ? 'Illustrative simulator data. '
            : 'History is read from the connected device. '}
        CSV contains the full visible range; charts reduce long ranges to at
        most 500 points for readability.
      </div>

      {error && (
        <div className={styles['fp-history-error']} role="alert">
          <AlertCircle aria-hidden="true" size={18} />
          <span>{error.message}</span>
          <button
            onClick={() => setRetryToken((current) => current + 1)}
            type="button"
          >
            <RotateCw aria-hidden="true" size={14} />
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className={styles['fp-chart-grid']} aria-label="Loading charts">
          {Array.from({ length: 4 }, (_, index) => (
            <div className={styles['fp-chart-skeleton']} key={index} />
          ))}
        </div>
      ) : error ? null : points.length === 0 ? (
        <div className={styles['fp-history-empty']}>
          <HistoryIcon aria-hidden="true" size={24} />
          <h2>No history in this range</h2>
          <p>Try a longer time range or check whether samples are available.</p>
        </div>
      ) : (
        <section
          className={styles['fp-chart-grid']}
          aria-label="Telemetry history charts"
        >
          <HistoryChart
            data={chartPoints}
            description="pH sensor reading"
            series={series.ph}
            title="pH"
            unit="pH"
          />
          <HistoryChart
            data={chartPoints}
            description="Dissolved solids"
            series={series.tds}
            title="TDS"
            unit="mg/L"
          />
          <HistoryChart
            data={chartPoints}
            description="Suspended particles"
            series={series.turbidity}
            title="Turbidity"
            unit="NTU"
          />
          <HistoryChart
            data={chartPoints}
            description="Tank percentage"
            series={series.level}
            title="Tank level"
            unit="%"
          />
          <HistoryChart
            data={chartPoints}
            description="Water and ambient air"
            series={series.temperature}
            title="Temperatures"
            unit="°C"
          />
          <HistoryChart
            data={chartPoints}
            description="Relative humidity"
            series={series.humidity}
            title="Humidity"
            unit="%RH"
          />
          <HistoryChart
            data={chartPoints}
            description="Flow sensor rates"
            series={series.flow}
            title="Flow"
            unit="L/min"
          />
        </section>
      )}

      {!loading && points.length > 0 && (
        <p className={styles['fp-chart-point-note']}>
          Showing {chartPoints.length.toLocaleString()} chart points from{' '}
          {points.length.toLocaleString()} samples.
        </p>
      )}
    </div>
  )
}
