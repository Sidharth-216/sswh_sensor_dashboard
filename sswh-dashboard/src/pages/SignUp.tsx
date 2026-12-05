import { ArrowLeft, Moon, Sun, UserPlus } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import sswhLogo from '../assets/sswh-logo.png'
import { useMockAuth } from '../auth/useMockAuth'
import { useTheme } from '../hooks/useTheme'
import styles from './Login.module.css'

export function SignUp() {
  const { signUp, isFirebaseAuth, isLoading, error: authError } = useMockAuth()
  const { isDark, toggle: toggleTheme } = useTheme()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      await signUp(email, password, fullName)
      navigate('/dashboard', { replace: true })
    } catch (signUpError) {
      setError(
        signUpError instanceof Error
          ? signUpError.message
          : 'Unable to create your account. Please try again.',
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
          <p className={styles['fp-eyebrow']}>Create SSWH Account</p>
          <h1>Join the Smart Sustainable Water Harvestment platform.</h1>
          <p>
            Register an account to access the SSWH Monitor Dashboard and track
            water quality, tank storage, and flow telemetry.
          </p>
          <Link className={styles['fp-back-link']} to="/">
            <ArrowLeft aria-hidden="true" size={15} />
            Back to SSWH home
          </Link>
        </section>

        <section
          className={styles['fp-login-form-card']}
          aria-labelledby="signup-title"
        >
          <div className={styles['fp-form-heading']}>
            <span className={styles['fp-form-icon']} aria-hidden="true">
              <UserPlus size={18} />
            </span>
            <div>
              <p className={styles['fp-card-kicker']}>New account</p>
              <h2 id="signup-title">Sign up</h2>
            </div>
          </div>
          <form onSubmit={submit}>
            <label htmlFor="fullName">Full name</label>
            <input
              autoComplete="name"
              disabled={submitting}
              id="fullName"
              name="fullName"
              placeholder="Enter your full name"
              required
              value={fullName}
              onChange={(event) => setFullName(event.currentTarget.value)}
              type="text"
            />
            <label htmlFor="signup-email">Email address</label>
            <input
              autoComplete="email"
              disabled={submitting}
              id="signup-email"
              name="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
              type="email"
            />
            <label htmlFor="signup-password">Password</label>
            <input
              autoComplete="new-password"
              disabled={submitting}
              id="signup-password"
              minLength={6}
              name="password"
              placeholder="At least 6 characters"
              required
              value={password}
              onChange={(event) => setPassword(event.currentTarget.value)}
              type="password"
            />
            <label htmlFor="confirmPassword">Confirm password</label>
            <input
              autoComplete="new-password"
              disabled={submitting}
              id="confirmPassword"
              minLength={6}
              name="confirmPassword"
              placeholder="Re-enter your password"
              required
              value={confirmPassword}
              onChange={(event) =>
                setConfirmPassword(event.currentTarget.value)
              }
              type="password"
            />
            <button disabled={isLoading || submitting} type="submit">
              {submitting ? 'Creating account…' : 'Create account'}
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
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
          <p className={styles['fp-auth-notice']} role="status">
            {isFirebaseAuth
              ? 'Accounts are registered through Firebase Authentication. An administrator assigns device read/control roles in the database.'
              : 'Running in simulator mode. Registering opens an interactive preview session for the SSWH Monitor Dashboard.'}
          </p>
        </section>
      </main>
    </div>
  )
}
