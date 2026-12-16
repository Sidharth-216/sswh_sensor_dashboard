import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { telemetrySource } from './index'
import { demoSource } from './demoSource'
import type { TelemetrySource } from './source'

interface DemoModeContextValue {
  isDemoActive: boolean
  toggleDemo: () => void
  setDemoActive: (active: boolean) => void
}

const DemoModeContext = createContext<DemoModeContextValue>({
  isDemoActive: false,
  toggleDemo: () => undefined,
  setDemoActive: () => undefined,
})

export function DemoModeProvider({ children }: { children: ReactNode }) {
  const [isDemoActive, setIsDemoActive] = useState(false)

  const toggleDemo = useCallback(() => {
    setIsDemoActive((current) => !current)
  }, [])

  const value = useMemo(
    () => ({
      isDemoActive,
      toggleDemo,
      setDemoActive: setIsDemoActive,
    }),
    [isDemoActive, toggleDemo],
  )

  return (
    <DemoModeContext.Provider value={value}>
      {children}
    </DemoModeContext.Provider>
  )
}

export function useDemoMode(): DemoModeContextValue {
  return useContext(DemoModeContext)
}

export function useActiveTelemetrySource(): {
  source: TelemetrySource
  isDemoActive: boolean
} {
  const { isDemoActive } = useDemoMode()
  return {
    source: isDemoActive ? demoSource : telemetrySource,
    isDemoActive,
  }
}
