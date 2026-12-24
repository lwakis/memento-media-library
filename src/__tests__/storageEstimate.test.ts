import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type StorageEstimateModule = typeof import('../lib/storageEstimate')

let formatBytes: StorageEstimateModule['formatBytes']
let refreshStorageEstimate: StorageEstimateModule['refreshStorageEstimate']
let storageEstimate: StorageEstimateModule['storageEstimate']

const setStorage = (estimate?: () => Promise<StorageEstimate>) => {
  Object.defineProperty(navigator, 'storage', {
    configurable: true,
    value: estimate ? { estimate } : undefined,
  })
}

beforeEach(async () => {
  vi.resetModules()
  ;({ formatBytes, refreshStorageEstimate, storageEstimate } = await import('../lib/storageEstimate'))
})

afterEach(() => {
  vi.unstubAllGlobals()
  Object.defineProperty(navigator, 'storage', { configurable: true, value: undefined })
  vi.restoreAllMocks()
})

describe('the storage estimate in diagnostics', () => {
  it('reports the last known usage and quota', async () => {
    setStorage(() => Promise.resolve({ usage: 1536, quota: 10240 }))
    refreshStorageEstimate()
    await vi.waitFor(() => expect(storageEstimate()).toEqual({ usage: 1536, quota: 10240 }))
    expect(storageEstimate()).not.toBe(storageEstimate())
  })

  it('keeps the last value when a refresh fails', async () => {
    setStorage(() => Promise.resolve({ usage: 2048, quota: 4096 }))
    refreshStorageEstimate()
    await vi.waitFor(() => expect(storageEstimate()?.usage).toBe(2048))
    setStorage(() => Promise.reject(new Error('gone')))
    refreshStorageEstimate()
    await vi.waitFor(() => expect(storageEstimate()).toBeNull())
  })

  it('does nothing when the browser has no storage API', () => {
    setStorage(undefined)
    expect(() => refreshStorageEstimate()).not.toThrow()
    expect(storageEstimate()).toBeNull()
  })

  it('defaults missing usage and quota to zero', async () => {
    setStorage(() => Promise.resolve({} as StorageEstimate))
    refreshStorageEstimate()
    await vi.waitFor(() => expect(storageEstimate()).toEqual({ usage: 0, quota: 0 }))
  })

  it('does nothing when there is no navigator', () => {
    vi.stubGlobal('navigator', undefined)
    expect(() => refreshStorageEstimate()).not.toThrow()
    expect(storageEstimate()).toBeNull()
  })

  it('prints bytes in readable units', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(1536)).toBe('1.5 KiB')
    expect(formatBytes(10 * 1024 * 1024)).toBe('10 MiB')
    expect(formatBytes(2 * 1024 ** 3)).toBe('2 GiB')
  })
})
