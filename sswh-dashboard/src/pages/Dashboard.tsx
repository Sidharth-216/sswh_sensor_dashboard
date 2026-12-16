import {
  ArrowRight,
  Check,
  CircleAlert,
  CircleCheck,
  Cpu,
  Droplets,
  Gauge,
  Radio,
  RefreshCw,
  RotateCcw,
  Thermometer,
  Waves,
  Wind,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMockAuth } from '../auth/useMockAuth'
import { DEVICE_ID } from '../config/constants'
import { thresholds } from '../config/thresholds'
import { IS_MOCK_SOURCE } from '../data'
import { useDemoMode } from '../data/DemoModeContext'
import { mockSource } from '../data/mockSource'
import { useLatest } from '../hooks/useLatest'
import { useMeta } from '../hooks/useMeta'
import { useOnline } from '../hooks/useOnline'
import { formatDateTime, formatNumber, formatUptime } from '../lib/format'
import { classifyPhReaction, classifyQuality } from '../lib/status'
import type { PartialLatestTelemetry, SensorKey } from '../types/telemetry'
import { StatusChip } from '../components/common/StatusChip'
import styles from './Dashboard.module.css'

interface QualityReadingProps {
  label: string
  metric: 'ph' | 'tds' | 'turbidity'
  sensor: SensorKey
  unit: string
  value: number | undefined
  valid: boolean | undefined
  threshold: string
  decimals: number
}

function QualityReading({
  label,
  metric,
  sensor,
  unit,
  value,
  valid,
  threshold,
  decimals,
}: QualityReadingProps) {
  const missing = typeof value !== 'number'
  const status =
    valid !== true || missing ? 'unknown' : classifyQuality(metric, value)
  const phReaction =
    metric === 'ph' && valid !== false && !missing
      ? classifyPhReaction(value)
      : undefined
  const statusChip =
    valid === false ? (
      <StatusChip label="Sensor error" status="bad" />
    ) : (
      <StatusChip
        label={
          valid === undefined && !missing ? 'Status unavailable' : undefined
        }
        status={status}
      />
    )

  return (
    <article
      className={styles['fp-quality-reading']}
      data-tone={metric === 'ph' ? (phReaction ?? 'unknown') : metric}
    >
      <div className={styles['fp-reading-topline']}>
        <h3>{label}</h3>
        <div className={styles['fp-reading-indicators']}>
          {phReaction && (
            <span className={styles['fp-ph-reaction']} data-tone={phReaction}>
              {phReaction === 'acidic'
                ? 'Acidic'
                : phReaction === 'alkaline'
                  ? 'Alkaline'
                  : phReaction === 'neutral'
                    ? 'Neutral'
                    : 'Reaction unknown'}
            </span>
          )}
          {statusChip}
        </div>
      </div>
      <div className={styles['fp-reading-value-row']}>
        <span className={styles['fp-reading-value']}>
          {valid === false
            ? 'Sensor error'
            : missing
              ? 'Not reported'
              : formatNumber(value, decimals)}
        </span>
        {valid !== false && !missing && (
          <span className={styles['fp-reading-unit']}>{unit}</span>
        )}
      </div>
      <p className={styles['fp-threshold']}>{threshold}</p>
      {valid === undefined && (
        <p className={styles['fp-field-note']}>Sensor status not reported</p>
      )}
      <span className="fp-sr-only">{sensor} sensor status</span>
    </article>
  )
}

interface ValueDisplayProps {
  label: string
  unit: string
  value: number | undefined
  decimals?: number
  valid?: boolean
  tone?: ReadingTone
}

type ReadingTone =
  | 'level'
  | 'water'
  | 'air'
  | 'humidity'
  | 'flow1'
  | 'flow2'
  | 'flow3'
  | 'signal'
  | 'uptime'
  | 'firmware'
  | 'contract'
  | 'neutral'

function ValueDisplay({
  label,
  unit,
  value,
  decimals = 1,
  valid,
  tone,
}: ValueDisplayProps) {
  const invalid = valid === false
  const missing = typeof value !== 'number'
  return (
    <div className={styles['fp-value-display']} data-tone={tone}>
      <span className={styles['fp-value-label']}>{label}</span>
      <span className={styles['fp-value-reading']}>
        {invalid
          ? 'Sensor error'
          : missing
            ? 'Not reported'
            : `${formatNumber(value, decimals)} ${unit}`}
      </span>
    </div>
  )
}

function TankLevel({
  latest,
  tankHeightCm,
}: {
  latest: PartialLatestTelemetry
  tankHeightCm: number | undefined
}) {
  const invalid = latest.ok?.level === false
  const level = Math.min(100, Math.max(0, latest.levelPct ?? 0))

  return (
    <section
      className={`${styles['fp-panel']} ${styles['fp-tank-panel']}`}
      aria-labelledby="tank-title"
    >
      <div className={styles['fp-panel-heading']}>
        <div>
          <span className={styles['fp-section-kicker']}>Storage</span>
          <h2 id="tank-title">Tank level</h2>
        </div>
        <span className={styles['fp-icon-well']} aria-hidden="true">
          <Waves size={18} />
        </span>
      </div>
      <div className={styles['fp-tank-content']}>
        <div
          className={styles['fp-tank-graphic']}
          role="img"
          aria-label={
            invalid
              ? 'Tank level sensor error'
              : `Tank level ${formatNumber(latest.levelPct, 1)} percent`
          }
        >
          <span className={styles['fp-tank-top']} />
          <span
            className={styles['fp-water-fill']}
            style={{ transform: `scaleY(${invalid ? 0 : level / 100})` }}
            aria-hidden="true"
          />
          <span className={styles['fp-tank-tick']} />
          <span className={styles['fp-tank-tick']} />
          <span className={styles['fp-tank-tick']} />
        </div>
        <div className={styles['fp-tank-reading']} data-tone="level">
          {invalid ? (
            <p className={styles['fp-sensor-error']}>Sensor error</p>
          ) : (
            <>
              <p className={styles['fp-tank-percent']}>
                {formatNumber(latest.levelPct, 1)}
                <span>%</span>
              </p>
              <p className={styles['fp-tank-centimeters']}>
                {formatNumber(latest.levelCm, 1)} cm water depth
              </p>
            </>
          )}
          <div className={styles['fp-tank-meta']}>
            <span>Tank capacity height</span>
            <strong>
              {formatNumber(tankHeightCm, 0, 'Not reported')}
              {typeof tankHeightCm === 'number' ? ' cm' : ''}
            </strong>
          </div>
          <ValueDisplay
            label="Sensor distance"
            unit="cm"
            value={invalid ? undefined : latest.distanceCm}
            tone="level"
          />
        </div>
      </div>
      {latest.ok?.level === undefined && (
        <p className={styles['fp-field-note']}>
          Level sensor status not reported
        </p>
      )}
    </section>
  )
}

function ActuatorState({
  label,
  active,
  activeLabel,
  inactiveLabel,
}: {
  label: string
  active: boolean | undefined
  activeLabel: string
  inactiveLabel: string
}) {
  const reported = typeof active === 'boolean'
  const stateLabel = !reported
    ? 'Not reported'
    : active
      ? activeLabel
      : inactiveLabel
  return (
    <div
      className={styles['fp-actuator']}
      data-active={active === true}
      data-reported={reported}
    >
      <span className={styles['fp-actuator-mark']} aria-hidden="true">
        <span />
      </span>
      <span className={styles['fp-actuator-label']}>{label}</span>
      <span className={styles['fp-actuator-state']}>{stateLabel}</span>
    </div>
  )
}

function DevPanel() {
  const { role, setRole } = useMockAuth()
  const [invalidPh, setInvalidPh] = useState(false)
  const [safeState, setSafeState] = useState(false)
  const [actuatorsToggled, setActuatorsToggled] = useState(false)
  const [offlineRequested, setOfflineRequested] = useState(false)
  const [unresponsive, setUnresponsive] = useState(false)
  const [lowLevel, setLowLevel] = useState(false)

  const reset = () => {
    mockSource.trigger('reset')
    setInvalidPh(false)
    setSafeState(false)
    setActuatorsToggled(false)
    setOfflineRequested(false)
    setUnresponsive(false)
    setLowLevel(false)
  }

  return (
    <details className={styles['fp-dev-panel']}>
      <summary>
        <span>Simulator controls</span>
        <span className={styles['fp-dev-label']}>Development only</span>
      </summary>
      <p>Trigger UI states without connecting a physical device.</p>
      <label className={styles['fp-mock-role']}>
        <span>Mock user role</span>
        <select
          aria-label="Mock user role"
          onChange={(event) => {
            const value = event.currentTarget.value
            if (
              value === 'signed-out' ||
              value === 'viewer' ||
              value === 'admin'
            ) {
              setRole?.(value)
            }
          }}
          value={role}
        >
          <option value="signed-out">Signed out</option>
          <option value="viewer">Viewer</option>
          <option value="admin">Admin</option>
        </select>
      </label>
      <div className={styles['fp-dev-actions']}>
        <button
          aria-pressed={invalidPh}
          onClick={() => {
            mockSource.trigger('invalidate-ph')
            setInvalidPh((value) => !value)
          }}
          type="button"
        >
          {invalidPh ? 'Restore pH sensor' : 'Simulate pH sensor error'}
        </button>
        <button
          aria-pressed={safeState}
          onClick={() => {
            mockSource.trigger('safe-state')
            setSafeState((value) => !value)
          }}
          type="button"
        >
          {safeState ? 'Clear safe state' : 'Activate safe state'}
        </button>
        <button
          aria-pressed={actuatorsToggled}
          onClick={() => {
            mockSource.trigger('toggle-actuators')
            setActuatorsToggled((value) => !value)
          }}
          type="button"
        >
          Toggle pump and valve states
        </button>
        <button
          aria-pressed={offlineRequested}
          onClick={() => {
            mockSource.trigger('offline')
            setOfflineRequested(true)
          }}
          type="button"
        >
          Simulate offline for 30 seconds
        </button>
        <button onClick={reset} type="button">
          <RotateCcw aria-hidden="true" size={14} />
          Reset simulator
        </button>
        <button
          onClick={() => mockSource.trigger('device-restart')}
          type="button"
        >
          Simulate device restart
        </button>
        <button
          onClick={() => mockSource.trigger('inject-fault')}
          type="button"
        >
          Inject LEVEL_SENSOR fault
        </button>
        <button
          aria-pressed={unresponsive}
          onClick={() => {
            mockSource.trigger('stop-responding')
            setUnresponsive((current) => !current)
          }}
          type="button"
        >
          {unresponsive ? 'Resume device responses' : 'Stop device responding'}
        </button>
        <button
          aria-pressed={lowLevel}
          onClick={() => {
            mockSource.trigger('low-level')
            setLowLevel((current) => !current)
          }}
          type="button"
        >
          {lowLevel ? 'Restore normal tank level' : 'Simulate low tank level'}
        </button>
      </div>
      <span className="fp-sr-only">
        These controls change simulated display data only.
      </span>
    </details>
  )
}

function RefreshReadingsButton({
  onClick,
  refreshing,
}: {
  onClick: () => void
  refreshing: boolean
}) {
  return (
    <button
      aria-label="Refresh dashboard readings"
      className={styles['fp-refresh-button']}
      data-refreshing={refreshing}
      disabled={refreshing}
      onClick={onClick}
      type="button"
    >
      <RefreshCw aria-hidden="true" size={16} />
      {refreshing ? 'Refreshing…' : 'Refresh'}
    </button>
  )
}

export function Dashboard() {
  const { isAdmin } = useMockAuth()
  const { isDemoActive } = useDemoMode()
  const { latest, error, loading, refreshing, refresh } = useLatest()
  const { meta } = useMeta()
  const { online } = useOnline(latest?.ts)
  const deviceName = meta?.name ?? DEVICE_ID
  const firmwareVersion = meta?.fwVersion ?? 'Not reported'

  if (loading) {
    return (
      <div
        className={styles['fp-skeleton-page']}
        aria-label="Loading dashboard"
      >
        <div className={styles['fp-skeleton-title']} />
        <div className={styles['fp-skeleton-row']} />
        <div className={styles['fp-skeleton-row']} />
      </div>
    )
  }

  if (!latest && !error) {
    return (
      <section className={styles['fp-empty-state']} role="status">
        <Radio aria-hidden="true" size={24} />
        <h1>Waiting for the device&apos;s first reading</h1>
        <p>
          The dashboard will show live readings when the device publishes its
          first telemetry sample.
        </p>
        <RefreshReadingsButton onClick={refresh} refreshing={refreshing} />
      </section>
    )
  }

  if (error || !latest) {
    return (
      <section className={styles['fp-empty-state']} role="alert">
        <CircleAlert aria-hidden="true" size={24} />
        <h1>Readings are unavailable</h1>
        <p>
          {error?.message ??
            'The device has not sent a reading yet. Check the connection and try again.'}
        </p>
        <RefreshReadingsButton onClick={refresh} refreshing={refreshing} />
      </section>
    )
  }

  const rssi = latest.rssi
  const signalBars =
    typeof rssi !== 'number'
      ? 0
      : rssi >= -55
        ? 4
        : rssi >= -65
          ? 3
          : rssi >= -75
            ? 2
            : 1

  return (
    <div className={styles['fp-dashboard']} data-online={online}>
      <section className={styles['fp-page-intro']}>
        <div>
          <p className={styles['fp-eyebrow']}>Live monitoring · {deviceName}</p>
          <h1>Water system overview</h1>
          <p className={styles['fp-intro-copy']}>
            A clear view of water quality, storage, and system activity.
          </p>
        </div>
        <div className={styles['fp-dashboard-actions']}>
          <RefreshReadingsButton onClick={refresh} refreshing={refreshing} />
          <Link className={styles['fp-history-link']} to="/history">
            View history <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </div>
      </section>

      {isDemoActive ? (
        <div className={styles['fp-illustrative-note']} role="note">
          <span className={styles['fp-demo-indicator']} aria-hidden="true" />
          Live demo simulation active — readings and tank level update every 3.5
          seconds. Click the top-right SSWH logo again to stop.
        </div>
      ) : IS_MOCK_SOURCE ? (
        <div className={styles['fp-illustrative-note']} role="note">
          <span className={styles['fp-demo-indicator']} aria-hidden="true" />
          Illustrative simulator readings — not live sensor measurements.
        </div>
      ) : (
        <div className={styles['fp-illustrative-note']} role="note">
          Readings are reported by the connected device; verify sensor validity
          and calibration before relying on them.
        </div>
      )}

      {latest.safeState === true && (
        <section className={styles['fp-safe-banner']} role="alert">
          <CircleAlert aria-hidden="true" size={20} />
          <div>
            <strong>Safe state active</strong>
            <p>
              The firmware reports that loads were turned off due to a critical
              sensor issue.
            </p>
          </div>
        </section>
      )}

      <div className={styles['fp-dashboard-grid']}>
        <section
          className={`${styles['fp-panel']} ${styles['fp-quality-panel']}`}
          aria-labelledby="quality-title"
        >
          <div className={styles['fp-panel-heading']}>
            <div>
              <span className={styles['fp-section-kicker']}>Water checks</span>
              <h2 id="quality-title">Quality readings</h2>
            </div>
            <span className={styles['fp-icon-well']} aria-hidden="true">
              <Droplets size={18} />
            </span>
          </div>
          <div className={styles['fp-quality-grid']}>
            <QualityReading
              label="pH"
              metric="ph"
              sensor="ph"
              value={latest.ph}
              valid={latest.ok?.ph}
              unit="pH"
              threshold={`${thresholds.ph.min}–${thresholds.ph.max} good`}
              decimals={2}
            />
            <QualityReading
              label="TDS"
              metric="tds"
              sensor="tds"
              value={latest.tds}
              valid={latest.ok?.tds}
              unit="mg/L"
              threshold={`≤${thresholds.tds.goodMax} good · ≤${thresholds.tds.warningMax} warning`}
              decimals={0}
            />
            <QualityReading
              label="Turbidity"
              metric="turbidity"
              sensor="turb"
              value={latest.turbidity}
              valid={latest.ok?.turb}
              unit="NTU"
              threshold={`≤${thresholds.turbidity.goodMax} good · ≤${thresholds.turbidity.warningMax} warning`}
              decimals={1}
            />
          </div>
          <p className={styles['fp-quality-disclaimer']}>
            Indicative thresholds only. Demonstration water is not certified
            drinking water.
          </p>
        </section>

        <TankLevel latest={latest} tankHeightCm={meta?.tankHeightCm} />

        <section
          className={`${styles['fp-panel']} ${styles['fp-environment-panel']}`}
          aria-labelledby="environment-title"
        >
          <div className={styles['fp-panel-heading']}>
            <div>
              <span className={styles['fp-section-kicker']}>Conditions</span>
              <h2 id="environment-title">Temperature & humidity</h2>
            </div>
            <span className={styles['fp-icon-well']} aria-hidden="true">
              <Thermometer size={18} />
            </span>
          </div>
          <div className={styles['fp-environment-grid']}>
            <div className={styles['fp-environment-reading']} data-tone="water">
              <span className={styles['fp-environment-label']}>
                <Thermometer aria-hidden="true" size={15} /> Water
              </span>
              <ValueDisplay
                label="Water temperature"
                unit="°C"
                value={latest.waterTempC}
                valid={latest.ok?.waterTemp}
                tone="water"
              />
            </div>
            <div className={styles['fp-environment-reading']} data-tone="air">
              <span className={styles['fp-environment-label']}>
                <Wind aria-hidden="true" size={15} /> Air
              </span>
              <ValueDisplay
                label="Air temperature"
                unit="°C"
                value={latest.airTempC}
                valid={latest.ok?.dht}
                tone="air"
              />
            </div>
            <div
              className={styles['fp-environment-reading']}
              data-tone="humidity"
            >
              <span className={styles['fp-environment-label']}>
                <Droplets aria-hidden="true" size={15} /> Humidity
              </span>
              <ValueDisplay
                label="Humidity"
                unit="%RH"
                value={latest.humidity}
                valid={latest.ok?.dht}
                tone="humidity"
              />
            </div>
          </div>
        </section>

        <section
          className={`${styles['fp-panel']} ${styles['fp-flow-panel']}`}
          aria-labelledby="flow-title"
        >
          <div className={styles['fp-panel-heading']}>
            <div>
              <span className={styles['fp-section-kicker']}>
                Water movement
              </span>
              <h2 id="flow-title">Flow meters</h2>
            </div>
            <span className={styles['fp-icon-well']} aria-hidden="true">
              <Gauge size={18} />
            </span>
          </div>
          <div className={styles['fp-flow-grid']}>
            {[
              {
                name: 'Flow 1',
                location: 'Inlet',
                rate: latest.flow1Lpm,
                total: latest.flow1TotalL,
              },
              {
                name: 'Flow 2',
                location: 'Used water',
                rate: latest.flow2Lpm,
                total: latest.flow2TotalL,
              },
              {
                name: 'Flow 3',
                location: 'Reuse output',
                rate: latest.flow3Lpm,
                total: latest.flow3TotalL,
              },
            ].map((flow) => (
              <article
                className={styles['fp-flow-reading']}
                data-tone={`flow${flow.name.slice(-1)}`}
                key={flow.name}
              >
                <span className={styles['fp-flow-name']}>{flow.name}</span>
                <span className={styles['fp-flow-location']}>
                  {flow.location}
                </span>
                <p className={styles['fp-flow-rate']}>
                  {formatNumber(flow.rate, 1)}
                  <span> L/min</span>
                </p>
                <p className={styles['fp-flow-total']}>
                  {formatNumber(flow.total, 1)} L total
                </p>
              </article>
            ))}
          </div>
        </section>

        <section
          className={`${styles['fp-panel']} ${styles['fp-actuator-panel']}`}
          aria-labelledby="actuator-title"
        >
          <div className={styles['fp-panel-heading']}>
            <div>
              <span className={styles['fp-section-kicker']}>
                Read-only states
              </span>
              <h2 id="actuator-title">Pumps & valves</h2>
            </div>
            <div className={styles['fp-actuator-heading-actions']}>
              <span className={styles['fp-readonly']}>Read only</span>
              {(isAdmin || isDemoActive) && (
                <Link className={styles['fp-open-control']} to="/control">
                  Open control
                  <ArrowRight aria-hidden="true" size={14} />
                </Link>
              )}
            </div>
          </div>
          <div className={styles['fp-actuator-grid']}>
            <div className={styles['fp-actuator-group']}>
              <h3>Pumps</h3>
              <ActuatorState
                active={latest.pump1}
                activeLabel="Running"
                inactiveLabel="Stopped"
                label="Pump 1"
              />
              <ActuatorState
                active={latest.pump2}
                activeLabel="Running"
                inactiveLabel="Stopped"
                label="Pump 2"
              />
              <ActuatorState
                active={latest.pump3}
                activeLabel="Running"
                inactiveLabel="Stopped"
                label="Pump 3"
              />
            </div>
            <div className={styles['fp-actuator-group']}>
              <h3>Valves</h3>
              <ActuatorState
                active={latest.valve1}
                activeLabel="Open"
                inactiveLabel="Closed"
                label="Valve 1"
              />
              <ActuatorState
                active={latest.valve2}
                activeLabel="Open"
                inactiveLabel="Closed"
                label="Valve 2"
              />
              <ActuatorState
                active={latest.valve3}
                activeLabel="Open"
                inactiveLabel="Closed"
                label="Valve 3"
              />
            </div>
          </div>
          <p className={styles['fp-actuator-footnote']}>
            States are reported by the device. This card is read-only; admins
            can use the separate control page.
          </p>
        </section>

        <section
          className={`${styles['fp-panel']} ${styles['fp-system-panel']}`}
          aria-labelledby="system-title"
        >
          <div className={styles['fp-panel-heading']}>
            <div>
              <span className={styles['fp-section-kicker']}>Device health</span>
              <h2 id="system-title">System details</h2>
            </div>
            <span className={styles['fp-icon-well']} aria-hidden="true">
              <Cpu size={18} />
            </span>
          </div>
          <div className={styles['fp-system-list']}>
            <div className={styles['fp-system-row']} data-tone="signal">
              <span>
                <Radio aria-hidden="true" size={15} /> Wi-Fi signal
              </span>
              <strong className={styles['fp-signal-value']}>
                <span aria-label={`${signalBars} of 4 signal bars`}>
                  {[0, 1, 2, 3].map((bar) => (
                    <i
                      aria-hidden="true"
                      className={
                        bar < signalBars
                          ? styles['fp-signal-bar-active']
                          : styles['fp-signal-bar']
                      }
                      key={bar}
                    />
                  ))}
                </span>
                {formatNumber(rssi, 0, '—')} dBm
              </strong>
            </div>
            <div className={styles['fp-system-row']} data-tone="uptime">
              <span>Uptime</span>
              <strong>{formatUptime(latest.uptimeS)}</strong>
            </div>
            <div className={styles['fp-system-row']} data-tone="firmware">
              <span>Firmware</span>
              <strong>{firmwareVersion}</strong>
            </div>
            <div className={styles['fp-system-row']} data-tone="contract">
              <span>Contract version</span>
              <strong>v{latest.schemaVersion ?? '—'}</strong>
            </div>
            <div className={styles['fp-safe-state-row']}>
              {latest.safeState === true ? (
                <>
                  <CircleAlert aria-hidden="true" size={16} />
                  Safe state is active
                </>
              ) : (
                <>
                  <CircleCheck aria-hidden="true" size={16} />
                  Safe state not active
                </>
              )}
            </div>
          </div>
        </section>
      </div>

      <details className={styles['fp-diagnostics']}>
        <summary>
          <span>Sensor diagnostics & sample details</span>
          <span className={styles['fp-diagnostics-hint']}>
            Raw ADC · validity flags · timestamp
          </span>
        </summary>
        <div className={styles['fp-diagnostics-content']}>
          <div className={styles['fp-diagnostic-group']}>
            <h3>Raw sensor values</h3>
            <ValueDisplay
              label="Raw pH"
              unit="ADC"
              value={latest.rawPh}
              valid={latest.ok?.ph}
              decimals={0}
            />
            <ValueDisplay
              label="Raw TDS"
              unit="ADC"
              value={latest.rawTds}
              valid={latest.ok?.tds}
              decimals={0}
            />
            <ValueDisplay
              label="Raw turbidity"
              unit="ADC"
              value={latest.rawTurb}
              valid={latest.ok?.turb}
              decimals={0}
            />
          </div>
          <div className={styles['fp-diagnostic-group']}>
            <h3>Sensor validity</h3>
            {[
              ['pH', latest.ok?.ph],
              ['TDS', latest.ok?.tds],
              ['Turbidity', latest.ok?.turb],
              ['Level', latest.ok?.level],
              ['Water temperature', latest.ok?.waterTemp],
              ['Air temperature & humidity', latest.ok?.dht],
            ].map(([label, valid]) => (
              <div className={styles['fp-validity-row']} key={String(label)}>
                <span>{label}</span>
                <span>
                  {valid === true
                    ? 'Valid'
                    : valid === false
                      ? 'Sensor error'
                      : 'Not reported'}
                </span>
              </div>
            ))}
          </div>
          <div className={styles['fp-diagnostic-group']}>
            <h3>Sample context</h3>
            <ValueDisplay
              label="Distance to water"
              unit="cm"
              value={latest.distanceCm}
            />
            <ValueDisplay
              label="Water depth"
              unit="cm"
              value={latest.levelCm}
            />
            <div className={styles['fp-value-display']}>
              <span className={styles['fp-value-label']}>Sample timestamp</span>
              <span className={styles['fp-value-reading']}>
                {formatDateTime(latest.ts)}
              </span>
            </div>
            <div className={styles['fp-value-display']}>
              <span className={styles['fp-value-label']}>Connection</span>
              <span className={styles['fp-value-reading']}>
                {online ? 'Within 20-second window' : 'Older than 20 seconds'}
              </span>
            </div>
          </div>
        </div>
      </details>

      {import.meta.env.DEV && IS_MOCK_SOURCE && <DevPanel />}
      <p className={styles['fp-threshold-note']}>
        <Check aria-hidden="true" size={14} />
        Quality colors are paired with text labels and are indicative only.
      </p>
    </div>
  )
}
