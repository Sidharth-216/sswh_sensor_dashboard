import { Info, MapPin, RadioTower, ShieldCheck, Waves } from 'lucide-react'
import { DEVICE_ID } from '../config/constants'
import { thresholds } from '../config/thresholds'
import { useMockAuth } from '../auth/useMockAuth'
import { IS_MOCK_SOURCE } from '../data'
import { useDemoMode } from '../data/DemoModeContext'
import { useMeta } from '../hooks/useMeta'
import { StatusChip } from '../components/common/StatusChip'
import styles from './Device.module.css'

export function Device() {
  const { userId, isFirebaseAuth } = useMockAuth()
  const { isDemoActive } = useDemoMode()
  const { meta, loading, error } = useMeta()

  if (loading) {
    return (
      <div
        className={styles['fp-device-skeleton']}
        aria-label="Loading device information"
      >
        <div />
        <div />
      </div>
    )
  }

  if (!meta && !error) {
    return (
      <div className={styles['fp-device-page']}>
        <section className={styles['fp-contract-card']} role="status">
          <div>
            <span className={styles['fp-card-kicker']}>Device metadata</span>
            <h1>Metadata not reported</h1>
            <p>
              The device has not published metadata yet. Device readings and
              history are managed independently.
            </p>
            {isFirebaseAuth && (
              <p>
                Signed-in UID: <code>{userId ?? 'Not signed in'}</code>
              </p>
            )}
          </div>
        </section>
      </div>
    )
  }

  if (error || !meta) {
    return (
      <section className={styles['fp-device-error']} role="alert">
        <Info aria-hidden="true" size={20} />
        <h1>Device details unavailable</h1>
        <p>
          {error?.message ?? 'No metadata has been reported for this device.'}
        </p>
        {isFirebaseAuth && (
          <p>
            Signed-in UID: <code>{userId ?? 'Not signed in'}</code>
          </p>
        )}
      </section>
    )
  }

  return (
    <div className={styles['fp-device-page']}>
      <header className={styles['fp-device-heading']}>
        <div>
          <p className={styles['fp-eyebrow']}>Reference & configuration</p>
          <h1>Device details</h1>
          <p>
            Read-only metadata and the quality thresholds currently shown in the
            dashboard.
          </p>
        </div>
        <span className={styles['fp-illustrative-tag']}>
          {isDemoActive
            ? 'Demo simulation'
            : IS_MOCK_SOURCE
              ? 'Illustrative metadata'
              : 'Device metadata'}
        </span>
      </header>

      <section
        className={styles['fp-device-card']}
        aria-labelledby="meta-title"
      >
        <div className={styles['fp-device-card-heading']}>
          <span className={styles['fp-device-icon']} aria-hidden="true">
            <RadioTower size={20} />
          </span>
          <div>
            <span className={styles['fp-card-kicker']}>Device metadata</span>
            <h2 id="meta-title">{meta.name}</h2>
          </div>
        </div>
        <dl className={styles['fp-meta-grid']}>
          <div>
            <dt>Device ID</dt>
            <dd>
              <code>{DEVICE_ID}</code>
            </dd>
          </div>
          {isFirebaseAuth && (
            <div>
              <dt>Signed-in UID</dt>
              <dd>
                <code>{userId ?? 'Not signed in'}</code>
              </dd>
            </div>
          )}
          <div>
            <dt>
              <MapPin aria-hidden="true" size={14} /> Location
            </dt>
            <dd>{meta.location}</dd>
          </div>
          <div>
            <dt>Firmware version</dt>
            <dd>{meta.fwVersion}</dd>
          </div>
          <div>
            <dt>Tank height</dt>
            <dd>{meta.tankHeightCm} cm</dd>
          </div>
          <div>
            <dt>Schema version</dt>
            <dd>v{meta.schemaVersion}</dd>
          </div>
          <div>
            <dt>Database path</dt>
            <dd>
              <code>devices/{DEVICE_ID}/meta</code>
            </dd>
          </div>
        </dl>
        <p className={styles['fp-readonly-note']}>
          This page only displays metadata. It does not update the device or
          database.
        </p>
      </section>

      <section
        className={styles['fp-threshold-card']}
        aria-labelledby="threshold-title"
      >
        <div className={styles['fp-device-card-heading']}>
          <span className={styles['fp-device-icon']} aria-hidden="true">
            <Waves size={20} />
          </span>
          <div>
            <span className={styles['fp-card-kicker']}>Display thresholds</span>
            <h2 id="threshold-title">Water quality indicators</h2>
          </div>
        </div>
        <p className={styles['fp-threshold-explainer']}>
          These values change badge labels and colors only; they do not control
          pumps, valves, or firmware.
        </p>
        <div className={styles['fp-threshold-table-wrap']}>
          <table className={styles['fp-threshold-table']}>
            <thead>
              <tr>
                <th scope="col">Measurement</th>
                <th scope="col">Good</th>
                <th scope="col">Warning</th>
                <th scope="col">Bad</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">pH</th>
                <td data-label="Good">
                  <StatusChip
                    label={`${thresholds.ph.min}–${thresholds.ph.max}`}
                    status="good"
                  />
                </td>
                <td data-label="Warning">—</td>
                <td data-label="Bad">
                  &lt; {thresholds.ph.min} or &gt; {thresholds.ph.max}
                </td>
              </tr>
              <tr>
                <th scope="row">TDS (mg/L)</th>
                <td data-label="Good">≤ {thresholds.tds.goodMax}</td>
                <td data-label="Warning">
                  &gt; {thresholds.tds.goodMax}–{thresholds.tds.warningMax}
                </td>
                <td data-label="Bad">&gt; {thresholds.tds.warningMax}</td>
              </tr>
              <tr>
                <th scope="row">Turbidity (NTU)</th>
                <td data-label="Good">≤ {thresholds.turbidity.goodMax}</td>
                <td data-label="Warning">
                  &gt; {thresholds.turbidity.goodMax}–
                  {thresholds.turbidity.warningMax}
                </td>
                <td data-label="Bad">&gt; {thresholds.turbidity.warningMax}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className={styles['fp-threshold-caveat']}>
          <ShieldCheck aria-hidden="true" size={17} />
          <p>
            Indicative values from IS 10500:2012. Confirm them against SSWH
            requirements. Demonstration water is not certified drinking water.
          </p>
        </div>
      </section>

      <section
        className={styles['fp-contract-card']}
        aria-labelledby="contract-title"
      >
        <div>
          <span className={styles['fp-card-kicker']}>Telemetry contract</span>
          <h2 id="contract-title">Shared device data</h2>
          <p>
            The dashboard reads current values from <code>latest</code> and
            historical samples from <code>history</code>.
          </p>
        </div>
        <div className={styles['fp-contract-paths']}>
          <code>devices/{DEVICE_ID}/latest</code>
          <code>
            devices/{DEVICE_ID}/history/{'{pushId}'}
          </code>
        </div>
      </section>
    </div>
  )
}
