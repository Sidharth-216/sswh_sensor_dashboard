import { firebaseSource } from './firebaseSource'
import { mockSource } from './mockSource'
import type { TelemetrySource } from './source'

const selectedSource =
  import.meta.env.MODE === 'test'
    ? 'mock'
    : import.meta.env.VITE_DATA_SOURCE || 'mock'

if (selectedSource !== 'mock' && selectedSource !== 'firebase') {
  throw new Error(
    `VITE_DATA_SOURCE="${selectedSource}" is invalid. Use "mock" or "firebase".`,
  )
}

export const IS_MOCK_SOURCE = selectedSource === 'mock'
export const telemetrySource: TelemetrySource = IS_MOCK_SOURCE
  ? mockSource
  : firebaseSource
