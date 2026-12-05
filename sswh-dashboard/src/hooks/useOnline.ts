import { ONLINE_WINDOW_MS } from '../config/constants'
import { isDeviceOnline } from '../lib/status'
import { useServerClock } from './useServerClock'

export function useOnline(timestamp: number | undefined) {
  const serverNow = useServerClock()
  return {
    online: isDeviceOnline(timestamp, serverNow, ONLINE_WINDOW_MS),
    serverNow,
  }
}
