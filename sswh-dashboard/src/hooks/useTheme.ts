import { useEffect, useState } from 'react'

type ThemePreference = 'system' | 'light' | 'dark'

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>('system')
  const [systemPrefersDark, setSystemPrefersDark] = useState(false)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const updateSystemTheme = () => setSystemPrefersDark(mediaQuery.matches)
    updateSystemTheme()
    mediaQuery.addEventListener('change', updateSystemTheme)
    return () => mediaQuery.removeEventListener('change', updateSystemTheme)
  }, [])

  useEffect(() => {
    if (preference === 'system') {
      document.documentElement.removeAttribute('data-theme')
    } else {
      document.documentElement.dataset.theme = preference
    }
  }, [preference])

  const isDark =
    preference === 'dark' || (preference === 'system' && systemPrefersDark)

  return {
    isDark,
    toggle: () => setPreference(isDark ? 'light' : 'dark'),
  }
}
