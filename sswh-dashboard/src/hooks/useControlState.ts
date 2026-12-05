import { useState } from 'react'
import { useMockAuth } from '../auth/useMockAuth'
import { telemetrySource } from '../data'
import type { CommandAck, DeviceCommands } from '../types/telemetry'
import { useSourceSubscription } from './useSourceSubscription'

export function useControlState() {
  const { isFirebaseAuth, authResolved, userId, role } = useMockAuth()
  const canSubscribe = !isFirebaseAuth || (authResolved && userId !== null)
  const subscriptionKey = `${userId ?? role}:${isFirebaseAuth ? 'firebase' : 'mock'}`
  const [commandsResult, setCommandsResult] = useState<{
    key: string
    value: DeviceCommands | null
    error: Error | null
  }>({ key: '', value: null, error: null })
  const [ackResult, setAckResult] = useState<{
    key: string
    value: CommandAck | null
    error: Error | null
  }>({ key: '', value: null, error: null })

  useSourceSubscription<DeviceCommands>({
    enabled: canSubscribe,
    subscriptionKey,
    subscribe: (onValue, onError) =>
      telemetrySource.subscribeCommands(onValue, onError),
    onValue(value) {
      setCommandsResult({ key: subscriptionKey, value, error: null })
    },
    onError(error) {
      setCommandsResult((current) => ({
        key: subscriptionKey,
        value: current.key === subscriptionKey ? current.value : null,
        error,
      }))
    },
  })
  useSourceSubscription<CommandAck | null>({
    enabled: canSubscribe,
    subscriptionKey,
    subscribe: (onValue, onError) =>
      telemetrySource.subscribeAck(onValue, onError),
    onValue(value) {
      setAckResult({ key: subscriptionKey, value, error: null })
    },
    onError(error) {
      setAckResult((current) => ({
        key: subscriptionKey,
        value: current.key === subscriptionKey ? current.value : null,
        error,
      }))
    },
  })

  const commandsCurrent = commandsResult.key === subscriptionKey
  const ackCurrent = ackResult.key === subscriptionKey
  return {
    commands: commandsCurrent ? commandsResult.value : null,
    ack: ackCurrent ? ackResult.value : null,
    error:
      (commandsCurrent ? commandsResult.error : null) ??
      (ackCurrent ? ackResult.error : null) ??
      (isFirebaseAuth && authResolved && !userId
        ? new Error('Sign in to load device control state.')
        : null),
  }
}
