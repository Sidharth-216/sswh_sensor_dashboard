import { ArrowLeft, KeyRound, Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import sswhLogo from '../assets/sswh-logo.png'
import { useMockAuth } from '../auth/useMockAuth'
import { useTheme } from '../hooks/useTheme'
import styles from './Login.module.css'

interface LocationState {
  from?: {
    pathname?: string
  }
}

export function Login() {
  const { signIn, isFirebaseAuth, isLoading, error: authError } = useMockAuth()
  const { isDark, toggle: toggleTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const fromPath = (location.state as LocationState | null)?.from?.pathname
  const redirectTarget =
    fromPath && fromPath !== '/login' && fromPath !== '/signup'
      ? fromPath
      : '/dashboard'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await signIn(email, password)
      navigate(redirectTarget, { replace: true })
    } catch (signInError) {
      setError(
        signInError instanceof Error
          ? signInError.message
          : 'Unable to sign in. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={styles['fp-auth-shell']}>
      <header className={styles['fp-auth-topbar']}>
        <Link className={styles['fp-auth-brand']} to="/">
          <img
            alt="SSWH logo"
            className={styles['fp-auth-brand-logo']}
            src={sswhLogo}
          />
          <span>SSWH</span>
        </Link>
        <button
          aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
          className={styles['fp-theme-toggle']}
          onClick={toggleTheme}
          type="button"
        >
          {isDark ? (
            <Sun aria-hidden="true" size={16} />
          ) : (
            <Moon aria-hidden="true" size={16} />
          )}
        </button>
      </header>

      <main className={styles['fp-login-page']}>
        <section className={styles['fp-login-story']}>
          <div className={styles['fp-login-logo-wrap']}>
            <img
              alt="SSWH Research Innovation Private Limited logo"
              className={styles['fp-login-logo']}
              src={sswhLogo}
            />
          </div>
          <p className={styles['fp-eyebrow']}>SSWH Monitor Platform</p>
          <h1>Sign in to your water system workspace.</h1>
          <p>
            Access live water-quality telemetry, tank levels, flow metrics, and
            historical charts for your SSWH installation.
          </p>
          <Link className={styles['fp-back-link']} to="/">
            <ArrowLeft aria-hidden="true" size={15} />
            Back to SSWH home
          </Link>
        </section>

        <section
          className={styles['fp-login-form-card']}
          aria-labelledby="login-title"
        >
          <div className={styles['fp-form-heading']}>
            <span className={styles['fp-form-icon']} aria-hidden="true">
              <KeyRound size={18} />
            </span>
            <div>
              <p className={styles['fp-card-kicker']}>Account access</p>
              <h2 id="login-title">Sign in</h2>
            </div>
          </div>
          <form onSubmit={submit}>
            <label htmlFor="email">Email address</label>
            <input
              autoComplete="email"
              disabled={submitting}
              id="email"
              name="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
              type="email"
            />
            <label htmlFor="password">Password</label>
            <input
              autoComplete="current-password"
              disabled={submitting}
              id="password"
              name="password"
              placeholder="Enter your password"
              required
              value={password}
              onChange={(event) => setPassword(event.currentTarget.value)}
              type="password"
            />
            <button disabled={isLoading || submitting} type="submit">
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          {error && (
            <p className={styles['fp-auth-error']} role="alert">
              {error}
            </p>
          )}
          {authError && (
            <p className={styles['fp-auth-error']} role="alert">
              {authError.message}
            </p>
          )}
          <p className={styles['fp-auth-switch']}>
            New to SSWH? <Link to="/signup">Create an account</Link>
          </p>
          <p className={styles['fp-auth-notice']} role="status">
            {isFirebaseAuth
              ? 'Sign in with your registered SSWH Firebase email and password. Access permissions are read from the project database.'
              : 'Running in simulator mode. Enter any valid email and password to preview the SSWH Monitor Dashboard.'}
          </p>
        </section>
      </main>
    </div>
  )
}
