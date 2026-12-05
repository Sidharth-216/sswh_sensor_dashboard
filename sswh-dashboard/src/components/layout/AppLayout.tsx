import { LogOut, Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import sswhLogo from '../../assets/sswh-logo.png'
import { DEVICE_ID } from '../../config/constants'
import { useLatest } from '../../hooks/useLatest'
import { useMeta } from '../../hooks/useMeta'
import { useOnline } from '../../hooks/useOnline'
import { useScrollProgress } from '../../hooks/useScrollProgress'
import { useTheme } from '../../hooks/useTheme'
import { formatAge } from '../../lib/format'
import { useMockAuth } from '../../auth/useMockAuth'
import styles from './AppLayout.module.css'

const navigation = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'History', to: '/history' },
  { label: 'Device', to: '/device' },
]

export function AppLayout() {
  const { latest, error } = useLatest()
  const { meta, error: metaError } = useMeta()
  const { online, serverNow } = useOnline(latest?.ts)
  const { isDark, toggle: toggleTheme } = useTheme()
  const {
    isAdmin,
    isFirebaseAuth,
    role,
    userEmail,
    signOut,
    error: authError,
  } = useMockAuth()
  const [signOutError, setSignOutError] = useState('')
  const progressRef = useScrollProgress()
  const deviceName = meta?.name ?? DEVICE_ID
  const deviceLocation = meta?.location ?? 'Location not set'
  const connectionError = error ?? metaError ?? authError

  const handleSignOut = () => {
    setSignOutError('')
    void signOut().catch((signOutFailure: unknown) => {
      setSignOutError(
        signOutFailure instanceof Error
          ? signOutFailure.message
          : 'Unable to sign out.',
      )
    })
  }

  return (
    <div className={styles['fp-shell']}>
      <header className={styles['fp-header']}>
        <div className={styles['fp-header-top']}>
          <NavLink
            className={styles['fp-brand']}
            to="/dashboard"
            aria-label="SSWH dashboard home"
          >
            <img
              alt=""
              aria-hidden="true"
              className={styles['fp-brand-logo']}
              src={sswhLogo}
            />
            <span>
              SSWH <span className={styles['fp-brand-light']}>Monitor</span>
            </span>
          </NavLink>
          <div className={styles['fp-top-actions']}>
            <NavLink className={styles['fp-sign-in']} to="/">
              Home
            </NavLink>
            {role !== 'signed-out' ? (
              <button
                className={styles['fp-sign-in']}
                onClick={handleSignOut}
                type="button"
              >
                <LogOut aria-hidden="true" size={14} />
                {userEmail ?? 'Sign out'}
              </button>
            ) : (
              <NavLink className={styles['fp-sign-in']} to="/login">
                Sign in
              </NavLink>
            )}
            <button
              aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
              className={styles['fp-theme-toggle']}
              onClick={toggleTheme}
              type="button"
            >
              {isDark ? (
                <Sun aria-hidden="true" size={17} />
              ) : (
                <Moon aria-hidden="true" size={17} />
              )}
            </button>
          </div>
        </div>
        <div className={styles['fp-header-bottom']}>
          <div className={styles['fp-device-identity']}>
            <span className={styles['fp-device-name']}>{deviceName}</span>
            <span className={styles['fp-location']}>{deviceLocation}</span>
            <span className={styles['fp-illustrative-tag']}>
              {isFirebaseAuth
                ? online
                  ? 'Live device'
                  : 'Firebase source'
                : 'Illustrative demo'}
            </span>
          </div>
          <div className={styles['fp-live-status']}>
            <span
              className={`${styles['fp-online-dot']} ${online ? styles['fp-dot-live'] : styles['fp-dot-offline']}`}
              aria-hidden="true"
            />
            <span
              className={online ? styles['fp-online'] : styles['fp-offline']}
            >
              {online ? 'Online' : 'Offline'}
            </span>
            <span className={styles['fp-updated']}>
              {online
                ? `Updated ${formatAge(latest?.ts, serverNow)}`
                : `Last seen ${formatAge(latest?.ts, serverNow)}`}
            </span>
            <span className={styles['fp-mode']}>{latest?.mode ?? '—'}</span>
          </div>
          {connectionError && (
            <span className={styles['fp-connection-error']} role="status">
              {connectionError.message}
            </span>
          )}
          {signOutError && (
            <span className={styles['fp-connection-error']} role="alert">
              {signOutError}
            </span>
          )}
        </div>
        <nav className={styles['fp-navigation']} aria-label="Main navigation">
          {[
            ...navigation,
            ...(isAdmin ? [{ label: 'Control', to: '/control' }] : []),
          ].map(({ label, to }) => (
            <NavLink
              key={to}
              className={({ isActive }) =>
                isActive
                  ? `${styles['fp-nav-link']} ${styles['fp-active']}`
                  : styles['fp-nav-link']
              }
              end={to === '/dashboard'}
              to={to}
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className={styles['fp-scroll-track']} aria-hidden="true">
          <div className={styles['fp-scroll-progress']} ref={progressRef} />
        </div>
      </header>
      <main className={styles['fp-main']}>
        <Outlet />
      </main>
      <footer className={styles['fp-footer']}>
        <span>SSWH · Read-only monitor</span>
        <span>Device updates expected every 5 seconds</span>
      </footer>
    </div>
  )
}
