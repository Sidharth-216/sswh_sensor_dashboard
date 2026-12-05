import { ArrowLeft, KeyRound, LockKeyhole } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMockAuth } from '../auth/useMockAuth'
import styles from './Login.module.css'

export function Login() {
  const { signIn, isFirebaseAuth, isLoading, error: authError } = useMockAuth()
  const navigate = useNavigate()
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
      navigate('/', { replace: true })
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
    <div className={styles['fp-login-page']}>
      <section className={styles['fp-login-story']}>
        <span className={styles['fp-login-icon']} aria-hidden="true">
          <LockKeyhole size={21} />
        </span>
        <p className={styles['fp-eyebrow']}>Private device monitoring</p>
        <h1>Sign in to your water system workspace.</h1>
        <p>
          Sign in with an approved SSWH project account to access the device
          workspace.
        </p>
        <Link className={styles['fp-back-link']} to="/">
          <ArrowLeft aria-hidden="true" size={15} />
          Back to monitoring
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
            id="password"
            name="password"
            placeholder="Enter your password"
            required
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
            type="password"
          />
          <button
            disabled={!isFirebaseAuth || isLoading || submitting}
            type="submit"
          >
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
        <p className={styles['fp-auth-notice']} role="status">
          {isFirebaseAuth
            ? 'Sign in with the email and password for your Firebase account. Your role is read from the project database.'
            : 'Firebase sign-in is disabled in mock mode. Set VITE_DATA_SOURCE=firebase to use the configured Firebase project.'}
        </p>
      </section>
    </div>
  )
}
