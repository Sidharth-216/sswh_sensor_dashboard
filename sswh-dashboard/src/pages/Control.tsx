import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  CircleX,
  OctagonAlert,
  Power,
  RotateCcw,
  ShieldCheck,
  TimerReset,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useMockAuth } from '../auth/useMockAuth'
import { useActiveTelemetrySource } from '../data/DemoModeContext'
import { useControlState } from '../hooks/useControlState'
import { useLatest } from '../hooks/useLatest'
import { useOnline } from '../hooks/useOnline'
import {
  buildFlowResetPatch,
  buildOutputPatch,
  buildSensorPatch,
  buildStopAllPatch,
  deriveOutputStatus,
  getCommandDisabledReason,
  getControlDisabledReason,
  getReasonMessage,
} from '../lib/control'
import type {
  CommandPatch,
  DeviceCommands,
  SensorsEnabled,
} from '../types/telemetry'
import type { FlowResetKey, OutputKey } from '../lib/control'
import styles from './Control.module.css'

const outputGroups: {
  title: string
  description: string
  outputs: {
    key: OutputKey
    label: string
    detail: string
    onLabel: string
    offLabel: string
  }[]
}[] = [
  {
    title: 'Pumps',
    description: 'Desired command and device-reported state',
    outputs: [
      {
        key: 'pump1',
        label: 'Pump 1',
        detail: 'Raw to filter',
        onLabel: 'Running',
        offLabel: 'Stopped',
      },
      {
        key: 'pump2',
        label: 'Pump 2',
        detail: 'Used water',
        onLabel: 'Running',
        offLabel: 'Stopped',
      },
      {
        key: 'pump3',
        label: 'Pump 3',
        detail: 'Reuse to garden',
        onLabel: 'Running',
        offLabel: 'Stopped',
      },
    ],
  },
  {
    title: 'Valves',
    description: 'Desired command and device-reported state',
    outputs: [
      {
        key: 'valve1',
        label: 'Valve 1',
        detail: 'Building taps',
        onLabel: 'Open',
        offLabel: 'Closed',
      },
      {
        key: 'valve2',
        label: 'Valve 2',
        detail: 'Drinking demo',
        onLabel: 'Open',
        offLabel: 'Closed',
      },
      {
        key: 'valve3',
        label: 'Valve 3',
        detail: 'Garden',
        onLabel: 'Open',
        offLabel: 'Closed',
      },
    ],
  },
]

const sensors: { key: keyof SensorsEnabled; label: string }[] = [
  { key: 'ph', label: 'pH' },
  { key: 'tds', label: 'TDS' },
  { key: 'turb', label: 'Turbidity' },
  { key: 'level', label: 'Water level' },
  { key: 'waterTemp', label: 'Water temperature' },
  { key: 'dht', label: 'DHT22 (air temperature & humidity)' },
]

const flowResets: {
  key: FlowResetKey
  label: string
  location: string
  totalKey: 'flow1TotalL' | 'flow2TotalL' | 'flow3TotalL'
}[] = [
  {
    key: 'resetFlow1',
    label: 'Flow 1',
    location: 'Inlet',
    totalKey: 'flow1TotalL',
  },
  {
    key: 'resetFlow2',
    label: 'Flow 2',
    location: 'Used water',
    totalKey: 'flow2TotalL',
  },
  {
    key: 'resetFlow3',
    label: 'Flow 3',
    location: 'Reuse output',
    totalKey: 'flow3TotalL',
  },
]

function getStatusIcon(kind: string) {
  if (kind === 'applied') return <CheckCircle2 aria-hidden="true" size={15} />
  if (kind === 'rejected') return <CircleX aria-hidden="true" size={15} />
  if (kind === 'no-response' || kind === 'no-ack')
    return <CircleHelp aria-hidden="true" size={15} />
  return <AlertTriangle aria-hidden="true" size={15} />
}

function numberValue(value: number | undefined) {
  return typeof value === 'number' ? `${value.toFixed(1)} L` : 'Not reported'
}

export function Control() {
  const { isAdmin, isFirebaseAuth } = useMockAuth()
  const { source, isDemoActive } = useActiveTelemetrySource()
  const effectiveAdmin = isAdmin || isDemoActive
  const effectiveFirebase = isFirebaseAuth && !isDemoActive
  const { latest, loading: latestLoading, error: latestError } = useLatest()
  const { commands, ack, error: controlError } = useControlState()
  const { online } = useOnline(latest?.ts)
  const [now, setNow] = useState(0)
  const [sending, setSending] = useState(false)
  const [stopAllSeq, setStopAllSeq] = useState<number | null>(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const commandPending =
    commands !== null &&
    (ack === null ? commands.seq > 0 : ack.seq < commands.seq)
  const dataError = latestError ?? controlError

  useEffect(() => {
    if (!commandPending) return
    const timer = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(timer)
  }, [commandPending])

  if (!effectiveAdmin) return <Navigate replace to="/dashboard" />

  if ((!latest || !commands) && dataError) {
    return (
      <section className={styles['fp-control-page']} role="alert">
        <h1>Control data is unavailable</h1>
        <p>{dataError.message}</p>
      </section>
    )
  }

  if (latestLoading || !commands) {
    return (
      <section className={styles['fp-control-page']} aria-busy="true">
        <p role="status">Loading control status…</p>
      </section>
    )
  }

  if (!latest) {
    return (
      <section className={styles['fp-control-page']} role="status">
        <h1>Waiting for the device&apos;s first reading</h1>
        <p>Control actions become available after fresh telemetry arrives.</p>
      </section>
    )
  }

  const safeState = latest.safeState === true
  const faultCode =
    typeof latest.faultCode === 'string' ? latest.faultCode : 'NONE'
  const faultActive = safeState || faultCode !== 'NONE'
  const commandDisabledReason = getCommandDisabledReason(
    effectiveAdmin,
    online,
    safeState,
  )
  const outputDisabledReason = getControlDisabledReason({
    isAdmin: effectiveAdmin,
    online,
    mode: commands.mode,
    safeState,
  })
  const controlDisabledReason = dataError?.message ?? outputDisabledReason
  const actionsDisabled = Boolean(
    commandDisabledReason || commandPending || dataError,
  )
  const stopAllPending =
    stopAllSeq !== null && (ack === null || ack.seq < stopAllSeq)

  const send = async (patch: CommandPatch) => {
    setErrorMessage('')
    setSuccessMessage('')
    setSending(true)
    try {
      await source.sendCommand(patch)
      setSuccessMessage(
        isDemoActive
          ? 'Demo command applied to simulated controls (Firebase is untouched).'
          : effectiveFirebase
            ? 'Command sent; waiting for device acknowledgement.'
            : 'Command submitted to the simulator; waiting for device acknowledgement.',
      )
      return true
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Command could not be sent.',
      )
      return false
    } finally {
      setSending(false)
    }
  }

  const changeMode = (mode: DeviceCommands['mode']) => {
    if (!window.confirm(`Switch the device to ${mode}?`)) return
    void send({ mode })
  }

  const changeOutput = (key: OutputKey, value: boolean) => {
    void send(buildOutputPatch(key, value))
  }

  const stopAll = () => {
    setStopAllSeq(commands.seq + 1)
    void send(buildStopAllPatch()).then((sent) => {
      if (!sent) setStopAllSeq(null)
    })
  }

  const resetFlow = (flow: (typeof flowResets)[number]) => {
    if (!window.confirm(`Reset the total for ${flow.label}?`)) return
    void send(buildFlowResetPatch(flow.key, commands))
  }

  const changeSensor = (key: keyof SensorsEnabled, enabled: boolean) => {
    const warning =
      'Disabling a sensor can block pumps that depend on it. The device has the final say.'
    if (!window.confirm(warning)) return
    void send(buildSensorPatch(key, enabled))
  }

  const acknowledgeFault = () => {
    void send({ ackFault: commands.ackFault + 1 })
  }

  return (
    <div className={styles['fp-control-page']}>
      <header className={styles['fp-control-intro']}>
        <div>
          <p className={styles['fp-control-eyebrow']}>Admin workspace</p>
          <h1>Device control</h1>
          <p>
            {isDemoActive
              ? 'Demo mode active — commands update simulated readings only and never write to Firebase.'
              : effectiveFirebase
                ? 'Commands are sent to the connected device. Firmware safety rules remain authoritative.'
                : 'Commands are simulated locally. No hardware is connected, and the device always has final authority.'}
          </p>
        </div>
        <span
          className={`${styles['fp-device-status']} ${online ? styles['fp-status-online'] : styles['fp-status-offline']}`}
        >
          {online ? 'Online' : 'Offline'}
        </span>
      </header>

      {!online && (
        <p className={styles['fp-offline-notice']} role="alert">
          Device offline: commands are not sent.
        </p>
      )}
      {dataError && (
        <p className={styles['fp-error-notice']} role="alert">
          {dataError.message}
        </p>
      )}
      {errorMessage && (
        <p className={styles['fp-error-notice']} role="alert">
          {errorMessage}
        </p>
      )}
      {successMessage && (
        <p className={styles['fp-success-notice']} role="status">
          {successMessage}
        </p>
      )}

      <section
        className={styles['fp-control-section']}
        aria-labelledby="mode-title"
      >
        <div className={styles['fp-section-heading']}>
          <div>
            <p>Operating mode</p>
            <h2 id="mode-title">Mode</h2>
          </div>
          <span className={styles['fp-mode-current']}>{commands.mode}</span>
        </div>
        <div className={styles['fp-mode-actions']}>
          {(['AUTO', 'MANUAL'] as const).map((mode) => (
            <button
              aria-pressed={commands.mode === mode}
              className={styles['fp-mode-button']}
              disabled={
                actionsDisabled ||
                Boolean(commandDisabledReason) ||
                commands.mode === mode
              }
              key={mode}
              onClick={() => changeMode(mode)}
              type="button"
            >
              {mode}
            </button>
          ))}
        </div>
        {commandDisabledReason && (
          <p className={styles['fp-control-reason']}>{commandDisabledReason}</p>
        )}
      </section>

      <section
        className={styles['fp-control-section']}
        aria-labelledby="outputs-title"
      >
        <div className={styles['fp-section-heading']}>
          <div>
            <p>Manual operation</p>
            <h2 id="outputs-title">Pumps & valves</h2>
          </div>
          <span className={styles['fp-readonly-tag']}>Admin only</span>
        </div>
        <div className={styles['fp-output-groups']}>
          {outputGroups.map((group) => (
            <section
              className={styles['fp-output-group']}
              key={group.title}
              aria-label={group.title}
            >
              <div className={styles['fp-output-group-heading']}>
                <h3>{group.title}</h3>
                <p>{group.description}</p>
              </div>
              {group.outputs.map((output) => {
                const desired = commands[output.key]
                const actual = latest[output.key]
                const status = deriveOutputStatus({
                  commandSeq: commands.seq,
                  ack,
                  desired,
                  actual,
                  commandTs: commands.ts,
                  now: now || commands.ts,
                })
                const disabledReason =
                  controlDisabledReason ??
                  (status.kind === 'pending' || status.kind === 'no-response'
                    ? status.label
                    : undefined)
                return (
                  <article className={styles['fp-output-row']} key={output.key}>
                    <div className={styles['fp-output-copy']}>
                      <strong>{output.label}</strong>
                      <span>{output.detail}</span>
                    </div>
                    <div className={styles['fp-output-state']}>
                      <span>
                        Desired: {desired ? output.onLabel : output.offLabel}
                      </span>
                      <span>
                        Actual: {actual ? output.onLabel : output.offLabel}
                      </span>
                      <span
                        className={`${styles['fp-command-status']} ${styles[`fp-status-${status.kind}`]}`}
                        data-kind={status.kind}
                      >
                        {getStatusIcon(status.kind)}
                        {status.label}
                      </span>
                    </div>
                    <button
                      aria-label={`${desired ? 'Turn off' : 'Turn on'} ${output.label}`}
                      aria-pressed={desired}
                      className={styles['fp-toggle']}
                      disabled={
                        Boolean(disabledReason) || actionsDisabled || sending
                      }
                      onClick={() => changeOutput(output.key, !desired)}
                      type="button"
                    >
                      {desired ? 'Turn off' : 'Turn on'}
                    </button>
                    {disabledReason && (
                      <p className={styles['fp-control-reason']}>
                        {disabledReason}
                      </p>
                    )}
                  </article>
                )
              })}
            </section>
          ))}
        </div>

        <div className={styles['fp-stop-area']}>
          <button
            className={styles['fp-stop-all']}
            disabled={
              !online ||
              !effectiveAdmin ||
              stopAllPending ||
              sending ||
              Boolean(dataError)
            }
            onClick={stopAll}
            type="button"
          >
            <Power aria-hidden="true" size={19} />
            STOP ALL
          </button>
          <p>
            Sends MANUAL and turns every pump and valve off in one command. No
            confirmation required.
          </p>
        </div>
      </section>

      <section
        className={styles['fp-control-section']}
        aria-labelledby="flows-title"
      >
        <div className={styles['fp-section-heading']}>
          <div>
            <p>Meter totals</p>
            <h2 id="flows-title">Flow sensors</h2>
          </div>
          <TimerReset aria-hidden="true" />
        </div>
        <div className={styles['fp-simple-list']}>
          {flowResets.map((flow) => (
            <div className={styles['fp-simple-row']} key={flow.key}>
              <div>
                <strong>{flow.label}</strong>
                <span>
                  {flow.location} · Current total{' '}
                  {numberValue(latest[flow.totalKey])}
                </span>
              </div>
              <button
                className={styles['fp-secondary-button']}
                disabled={actionsDisabled || sending}
                onClick={() => resetFlow(flow)}
                type="button"
              >
                <RotateCcw aria-hidden="true" size={15} />
                Reset total
              </button>
            </div>
          ))}
        </div>
      </section>

      <section
        className={styles['fp-control-section']}
        aria-labelledby="sensors-title"
      >
        <div className={styles['fp-section-heading']}>
          <div>
            <p>Settings only</p>
            <h2 id="sensors-title">Sensors</h2>
          </div>
          <ShieldCheck aria-hidden="true" />
        </div>
        <p className={styles['fp-sensor-warning']}>
          Disabling a sensor can block pumps that depend on it. The device has
          the final say. The ESP32 will report a disabled sensor as ok:false.
        </p>
        <div className={styles['fp-sensor-grid']}>
          {sensors.map((sensor) => {
            const enabled = commands.sensorsEnabled[sensor.key]
            const validity =
              sensor.key === 'dht' ? latest.ok?.dht : latest.ok?.[sensor.key]
            return (
              <div className={styles['fp-sensor-row']} key={sensor.key}>
                <div>
                  <strong>{sensor.label}</strong>
                  <span>
                    Desired: {enabled ? 'Enabled' : 'Disabled'} · Device:{' '}
                    {validity === false
                      ? 'ok:false'
                      : validity === true
                        ? 'ok:true'
                        : 'Not reported'}
                  </span>
                </div>
                <button
                  aria-label={`${enabled ? 'Disable' : 'Enable'} ${sensor.label}`}
                  aria-pressed={enabled}
                  className={styles['fp-toggle']}
                  disabled={actionsDisabled || sending}
                  onClick={() => changeSensor(sensor.key, !enabled)}
                  type="button"
                >
                  {enabled ? 'Disable' : 'Enable'}
                </button>
              </div>
            )
          })}
        </div>
      </section>

      <section
        className={`${styles['fp-control-section']} ${faultActive ? styles['fp-fault-active'] : ''}`}
        aria-labelledby="fault-title"
      >
        <div className={styles['fp-section-heading']}>
          <div>
            <p>Device protection</p>
            <h2 id="fault-title">Fault status</h2>
          </div>
          {faultActive ? (
            <OctagonAlert aria-hidden="true" />
          ) : (
            <ShieldCheck aria-hidden="true" />
          )}
        </div>
        <div className={styles['fp-fault-details']}>
          <p>
            <strong>Fault code</strong>
            <span>{faultCode}</span>
          </p>
          <p>
            <strong>Safe state</strong>
            <span>{safeState ? 'Active' : 'Not active'}</span>
          </p>
        </div>
        {faultActive && (
          <button
            className={styles['fp-secondary-button']}
            disabled={
              !online ||
              !effectiveAdmin ||
              commandPending ||
              sending ||
              Boolean(dataError)
            }
            onClick={acknowledgeFault}
            type="button"
          >
            Acknowledge fault
          </button>
        )}
      </section>

      <div className={styles['fp-control-footer']} role="status">
        {commandPending
          ? deriveOutputStatus({
              commandSeq: commands.seq,
              ack,
              desired: commands.pump1,
              actual: latest.pump1,
              commandTs: commands.ts,
              now: now || commands.ts,
            }).label
          : ack
            ? `Command sequence ${commands.seq} · Acknowledged sequence ${ack.seq} · ${ack.reason === 'OK' ? 'Ready' : getReasonMessage(ack.reason)}`
            : `Command sequence ${commands.seq} · No acknowledgement yet`}
      </div>
    </div>
  )
}
