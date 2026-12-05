import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatNumber } from '../../lib/format'
import type { HistoryPoint } from '../../types/telemetry'
import styles from './HistoryChart.module.css'

export interface ChartSeries {
  key: keyof HistoryPoint
  label: string
  color: string
}

interface HistoryChartProps {
  title: string
  description: string
  unit: string
  data: HistoryPoint[]
  series: ChartSeries[]
}

function formatTime(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function HistoryChart({
  title,
  description,
  unit,
  data,
  series,
}: HistoryChartProps) {
  return (
    <figure className={styles['fp-chart-card']}>
      <figcaption className={styles['fp-chart-heading']}>
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <span className={styles['fp-chart-unit']}>{unit}</span>
      </figcaption>
      <div
        className={styles['fp-chart-area']}
        role="img"
        aria-label={`${title} history chart`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
          >
            <CartesianGrid
              stroke="var(--fp-border-soft)"
              strokeDasharray="3 5"
              vertical={false}
            />
            <XAxis
              axisLine={false}
              dataKey="ts"
              minTickGap={28}
              tick={{ fill: 'var(--fp-muted)', fontSize: 10 }}
              tickFormatter={formatTime}
              tickLine={false}
            />
            <YAxis
              domain={['dataMin', 'dataMax']}
              axisLine={false}
              tick={{ fill: 'var(--fp-muted)', fontSize: 10 }}
              tickLine={false}
              width={40}
            />
            <Tooltip
              contentStyle={{
                background: 'var(--fp-surface)',
                border: '1px solid var(--fp-border)',
                borderRadius: '8px',
                color: 'var(--fp-ink)',
                fontSize: '12px',
              }}
              formatter={(value, name) => [
                `${formatNumber(Number(value), 1)} ${unit}`,
                name,
              ]}
              labelFormatter={(label) =>
                new Date(Number(label)).toLocaleString()
              }
            />
            {series.map((item) => (
              <Line
                dataKey={item.key}
                dot={false}
                isAnimationActive={false}
                key={item.key}
                name={item.label}
                stroke={item.color}
                strokeWidth={2}
                type="monotone"
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className={styles['fp-chart-legend']} aria-label="Chart series">
        {series.map((item) => (
          <span key={item.key}>
            <i style={{ backgroundColor: item.color }} aria-hidden="true" />
            {item.label}
          </span>
        ))}
      </div>
    </figure>
  )
}
