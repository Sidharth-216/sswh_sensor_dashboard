import type { HistoryPoint } from '../types/telemetry'

export const HISTORY_CSV_COLUMNS: (keyof HistoryPoint)[] = [
  'ts',
  'ph',
  'tds',
  'turbidity',
  'levelPct',
  'waterTempC',
  'airTempC',
  'humidity',
  'flow1Lpm',
  'flow2Lpm',
  'flow3Lpm',
]

function escapeCsvValue(value: number | string): string {
  const text = String(value)
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function historyToCsv(points: HistoryPoint[]): string {
  const header = HISTORY_CSV_COLUMNS.join(',')
  const rows = points.map((point) =>
    HISTORY_CSV_COLUMNS.map((column) => escapeCsvValue(point[column])).join(
      ',',
    ),
  )
  return [header, ...rows].join('\r\n')
}

export function downloadHistoryCsv(points: HistoryPoint[], fileName: string) {
  const blob = new Blob([historyToCsv(points)], {
    type: 'text/csv;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}
