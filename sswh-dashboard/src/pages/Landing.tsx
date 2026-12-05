import {
  Activity,
  ArrowDown,
  ArrowRight,
  Droplets,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import sswhLogo from '../assets/sswh-logo.png'
import { useMockAuth } from '../auth/useMockAuth'
import { useTheme } from '../hooks/useTheme'
import styles from './Landing.module.css'

const overviewPillars = [
  {
    icon: Activity,
    kicker: '01 · How It Works',
    title: 'Sense, Sync & Protect',
    description:
      'Field sensors measure water quality, tank level, temperature, humidity, and flow every 5 seconds to Firebase Realtime Database, with firmware safe-state protection.',
  },
  {
    icon: Droplets,
    kicker: '02 · Key Features',
    title: 'Live Monitoring & Trends',
    description:
      'Track pH, TDS, turbidity, tank depth, three flow channels, pump and valve states, 1 h–24 h historical charts, and one-click CSV exports.',
  },
  {
    icon: ShieldCheck,
    kicker: '03 · Applications & Impact',
    title: 'Sustainable Water Reuse',
    description:
      'Built for rainwater harvesting, greywater reuse loops, and institutional installations with role-based visibility and admin relay control.',
  },
]

export function Landing() {
  const { role, signOut } = useMockAuth()
  const { isDark, toggle: toggleTheme } = useTheme()
  const isAuthenticated = role !== 'signed-out'

  const handleSignOut = () => {
    void signOut()
  }

  return (
    <div className={styles['fp-landing']}>
      <header className={styles['fp-landing-header']}>
        <div className={styles['fp-landing-nav-inner']}>
          <Link className={styles['fp-landing-brand']} to="/">
            <img
              alt="SSWH Research Innovation Private Limited official logo"
              className={styles['fp-landing-brand-logo']}
              src={sswhLogo}
            />
            <span>
              SSWH{' '}
              <span className={styles['fp-landing-brand-sub']}>
                Water Harvestment
              </span>
            </span>
          </Link>

          <nav
            aria-label="Landing page sections"
            className={styles['fp-landing-links']}
          >
            <a href="#platform-overview">Overview</a>
          </nav>

          <div className={styles['fp-landing-nav-actions']}>
            {isAuthenticated ? (
              <>
                <Link className={styles['fp-nav-btn-signup']} to="/dashboard">
                  Dashboard
                </Link>
                <button
                  className={styles['fp-nav-btn-login']}
                  onClick={handleSignOut}
                  type="button"
                >
                  <LogOut aria-hidden="true" size={14} />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link className={styles['fp-nav-btn-login']} to="/login">
                  Login
                </Link>
                <Link className={styles['fp-nav-btn-signup']} to="/signup">
                  Sign Up
                </Link>
              </>
            )}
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
          </div>
        </div>
      </header>

      <main>
        <section className={styles['fp-hero']} aria-labelledby="landing-title">
          <div className={styles['fp-landing-container']}>
            <div className={styles['fp-hero-inner']}>
              <div className={styles['fp-hero-logo-wrap']}>
                <img
                  alt="SSWH Research Innovation Private Limited logo"
                  className={styles['fp-hero-logo']}
                  src={sswhLogo}
                />
              </div>
              <p className={styles['fp-eyebrow']}>
                SSWH Research Innovation Private Limited
              </p>
              <h1 id="landing-title">Smart Sustainable Water Harvestment</h1>
              <p className={styles['fp-hero-subtitle']}>
                An intelligent approach to water harvesting, monitoring, and
                sustainable water management.
              </p>
              <p className={styles['fp-hero-product-intro']}>
                SSWH is designed to support sustainable water harvesting and
                intelligent water monitoring — bringing water quality, tank
                levels, flow activity, and system oversight together in one
                clear monitor platform.
              </p>

              <div className={styles['fp-hero-actions']}>
                {isAuthenticated ? (
                  <>
                    <Link className={styles['fp-btn-primary']} to="/dashboard">
                      Open Monitor Dashboard
                      <ArrowRight aria-hidden="true" size={16} />
                    </Link>
                    <button
                      className={styles['fp-btn-secondary']}
                      onClick={handleSignOut}
                      type="button"
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <Link className={styles['fp-btn-primary']} to="/signup">
                      Sign Up
                      <ArrowRight aria-hidden="true" size={16} />
                    </Link>
                    <Link className={styles['fp-btn-secondary']} to="/login">
                      Login
                    </Link>
                  </>
                )}
              </div>

              <a
                className={styles['fp-hero-explore']}
                href="#platform-overview"
              >
                Platform overview
                <ArrowDown aria-hidden="true" size={15} />
              </a>
            </div>
          </div>
        </section>

        <section
          className={`${styles['fp-section']} ${styles['fp-section-alt']}`}
          id="platform-overview"
          aria-labelledby="overview-heading"
        >
          <div className={styles['fp-landing-container']}>
            <div className={styles['fp-section-header']}>
              <p className={styles['fp-eyebrow']}>Platform Overview</p>
              <h2 id="overview-heading">
                Connected telemetry for responsible water management
              </h2>
              <p className={styles['fp-section-lead']}>
                Replace manual tank checks and uncertain water quality with
                continuous sensor telemetry, clear safety indicators, and
                role-based dashboard oversight.
              </p>
            </div>
            <div className={styles['fp-grid-3']}>
              {overviewPillars.map((pillar) => {
                const Icon = pillar.icon
                return (
                  <article className={styles['fp-card']} key={pillar.title}>
                    <span className={styles['fp-card-icon']} aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <span className={styles['fp-step-number']}>
                      {pillar.kicker}
                    </span>
                    <h3>{pillar.title}</h3>
                    <p>{pillar.description}</p>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        <section className={styles['fp-section']} aria-labelledby="cta-heading">
          <div className={styles['fp-landing-container']}>
            <div className={styles['fp-cta-box']}>
              <div className={styles['fp-cta-copy']}>
                <h2 id="cta-heading">Access the SSWH Monitor Dashboard</h2>
                <p>
                  {isAuthenticated
                    ? 'You are signed in and ready to view live telemetry, historical trends, and device details.'
                    : 'Sign up for an account or log in with your existing credentials to open the monitor dashboard.'}
                </p>
              </div>
              <div className={styles['fp-cta-actions']}>
                {isAuthenticated ? (
                  <Link className={styles['fp-btn-primary']} to="/dashboard">
                    Go to Dashboard
                    <ArrowRight aria-hidden="true" size={16} />
                  </Link>
                ) : (
                  <>
                    <Link className={styles['fp-btn-primary']} to="/signup">
                      Sign Up
                      <ArrowRight aria-hidden="true" size={16} />
                    </Link>
                    <Link className={styles['fp-btn-secondary']} to="/login">
                      Login
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles['fp-landing-footer']}>
        <div className={styles['fp-landing-container']}>
          <div className={styles['fp-footer-inner']}>
            <div className={styles['fp-footer-brand']}>
              <img alt="SSWH logo" src={sswhLogo} />
              <div>
                <strong>SSWH Research Innovation Private Limited</strong>
                <span>Smart Sustainable Water Harvestment</span>
              </div>
            </div>
            <div className={styles['fp-footer-links']}>
              <a href="#platform-overview">Overview</a>
              {isAuthenticated ? (
                <Link to="/dashboard">Monitor Dashboard</Link>
              ) : (
                <>
                  <Link to="/login">Login</Link>
                  <Link to="/signup">Sign Up</Link>
                </>
              )}
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
