import { beforeEach, describe, expect, it, vi } from 'vitest'

const firebaseMocks = vi.hoisted(() => ({
  get: vi.fn(),
  increment: vi.fn((amount: number) => ({ increment: amount })),
  onValue: vi.fn(),
  ref: vi.fn((_db: unknown, path: string) => ({ path })),
  serverTimestamp: vi.fn(() => 'server-timestamp'),
  update: vi.fn(),
  services: {
    auth: { currentUser: { uid: 'admin-uid' } as { uid: string } | null },
    db: {},
  },
}))

vi.mock('./firebaseClient', () => ({
  getFirebaseServices: () => firebaseMocks.services,
}))

vi.mock('firebase/database', () => ({
  endAt: vi.fn(),
  get: firebaseMocks.get,
  increment: firebaseMocks.increment,
  onValue: firebaseMocks.onValue,
  orderByChild: vi.fn(),
  query: vi.fn(),
  ref: firebaseMocks.ref,
  serverTimestamp: firebaseMocks.serverTimestamp,
  startAt: vi.fn(),
  update: firebaseMocks.update,
}))

import { firebaseSource } from './firebaseSource'

function snapshotFor(path: string, value: unknown) {
  return {
    path,
    val: () => value,
  }
}

describe('firebase command writes', () => {
  beforeEach(() => {
    firebaseMocks.services.auth.currentUser = { uid: 'admin-uid' }
    firebaseMocks.get.mockImplementation(
      async (reference: { path: string }) => {
        if (reference.path.endsWith('/latest')) {
          return snapshotFor(reference.path, { ts: Date.now() })
        }
        if (reference.path === '.info/connected') {
          return snapshotFor(reference.path, true)
        }
        return snapshotFor(reference.path, 0)
      },
    )
    firebaseMocks.update.mockResolvedValue(undefined)
  })

  describe('Firebase missing-node defaults', () => {
    beforeEach(() => {
      firebaseMocks.onValue.mockReset()
      firebaseMocks.onValue.mockImplementation(
        (
          _reference: unknown,
          onData: (snapshot: {
            exists: () => boolean
            val: () => unknown
          }) => void,
        ) => {
          onData({ exists: () => false, val: () => null })
          return () => undefined
        },
      )
    })

    it('emits null for a missing latest reading without reporting an error', () => {
      const onData = vi.fn()
      const onError = vi.fn()

      firebaseSource.subscribeLatest(onData, onError)

      expect(onData).toHaveBeenCalledWith(null)
      expect(onError).not.toHaveBeenCalled()
    })

    it('emits default commands for an uninitialized command node', () => {
      const onData = vi.fn()
      const onError = vi.fn()

      firebaseSource.subscribeCommands(onData, onError)

      expect(onData).toHaveBeenCalledWith(
        expect.objectContaining({
          mode: 'AUTO',
          pump1: false,
          pump2: false,
          pump3: false,
          valve1: false,
          valve2: false,
          valve3: false,
          seq: 0,
        }),
      )
      expect(onError).not.toHaveBeenCalled()
    })

    it('fills defaults when an existing command node only contains a partial update', () => {
      firebaseMocks.onValue.mockImplementationOnce(
        (
          _reference: unknown,
          onData: (snapshot: {
            exists: () => boolean
            val: () => unknown
          }) => void,
        ) => {
          onData({
            exists: () => true,
            val: () => ({ mode: 'MANUAL', seq: 3 }),
          })
          return () => undefined
        },
      )
      const onData = vi.fn()
      const onError = vi.fn()

      firebaseSource.subscribeCommands(onData, onError)

      expect(onData).toHaveBeenCalledWith(
        expect.objectContaining({
          mode: 'MANUAL',
          pump1: false,
          valve3: false,
          seq: 3,
          sensorsEnabled: expect.objectContaining({ ph: true, dht: true }),
        }),
      )
      expect(onError).not.toHaveBeenCalled()
    })

    it('emits null for an uninitialized acknowledgement node', () => {
      const onData = vi.fn()
      const onError = vi.fn()

      firebaseSource.subscribeAck(onData, onError)

      expect(onData).toHaveBeenCalledWith(null)
      expect(onError).not.toHaveBeenCalled()
    })

    it('treats a history node with no children as an empty result', async () => {
      firebaseMocks.get.mockResolvedValue({
        exists: () => false,
        forEach: () => false,
      })

      await expect(firebaseSource.queryHistory(0, Date.now())).resolves.toEqual(
        [],
      )
    })
  })

  it('sends one atomic update with sequence metadata and a nested sensor patch', async () => {
    await firebaseSource.sendCommand({ sensorsEnabled: { ph: false } })

    expect(firebaseMocks.update).toHaveBeenCalledTimes(1)
    expect(firebaseMocks.update).toHaveBeenCalledWith(
      { path: 'devices/sswh-001/commands' },
      {
        'sensorsEnabled/ph': false,
        seq: { increment: 1 },
        ts: 'server-timestamp',
        updatedBy: 'admin-uid',
      },
    )
  })

  it('rejects offline commands before issuing any database write', async () => {
    firebaseMocks.get.mockImplementation(
      async (reference: { path: string }) => {
        if (reference.path.endsWith('/latest')) {
          return snapshotFor(reference.path, { ts: Date.now() - 30_000 })
        }
        if (reference.path === '.info/connected') {
          return snapshotFor(reference.path, true)
        }
        return snapshotFor(reference.path, 0)
      },
    )

    await expect(
      firebaseSource.sendCommand({ mode: 'MANUAL' }),
    ).rejects.toThrow('Device offline: commands are not sent.')
    expect(firebaseMocks.update).not.toHaveBeenCalled()
  })

  it('rejects commands when the Firebase client is disconnected', async () => {
    firebaseMocks.get.mockImplementation(
      async (reference: { path: string }) => {
        if (reference.path.endsWith('/latest')) {
          return snapshotFor(reference.path, { ts: Date.now() })
        }
        if (reference.path === '.info/connected') {
          return snapshotFor(reference.path, false)
        }
        return snapshotFor(reference.path, 0)
      },
    )

    await expect(
      firebaseSource.sendCommand({ mode: 'MANUAL' }),
    ).rejects.toThrow('Firebase is offline: command was not sent.')
    expect(firebaseMocks.update).not.toHaveBeenCalled()
  })

  it('requires an authenticated user before writing commands', async () => {
    firebaseMocks.services.auth.currentUser = null

    await expect(
      firebaseSource.sendCommand({ mode: 'MANUAL' }),
    ).rejects.toThrow('Sign in with an admin account before sending commands.')
    expect(firebaseMocks.update).not.toHaveBeenCalled()
  })
})
