/* one place that knows how to ask a stranger for json and how to give up politely */
import { LIMITS } from '../config'

export const DEFAULT_TIMEOUT = LIMITS.requestTimeoutMs
/** above this a lookup is "slow" and worth surfacing in diagnostics */
export const SLOW_REQUEST_MS = 2000

/** a fetch-shaped function, narrow enough that a test can hand over three lines */
export type FetchResponse = {
  ok: boolean
  status?: number
  json: () => Promise<unknown>
  /** real fetch has it, test doubles may not */
  headers?: { get: (name: string) => string | null }
}
export type FetchInit = { signal?: AbortSignal; headers?: Record<string, string>; method?: string; body?: string }
export type FetchLike = (url: string, init?: FetchInit) => Promise<FetchResponse>

export const netFetch: FetchLike = async (url, init) => {
  const response = await fetch(url, init)
  return { ok: response.ok, status: response.status, json: () => response.json(), headers: response.headers }
}

/** a rate-limited request is a different event from a broken one; callers can see both */
export type FetchResult<T = unknown> = {
  value: T | null
  rateLimited: boolean
  /** wall time including one retry, in milliseconds */
  elapsedMs: number
  /** correlation id shared by the retry and the diagnostics panel */
  requestId: string
  /** true once elapsedMs crosses SLOW_REQUEST_MS */
  slow: boolean
}
let rateLimitedCount = 0
const latencies: number[] = []
export function rateLimitEvents(): number { return rateLimitedCount }
export function resetRateLimitEvents(): void { rateLimitedCount = 0; latencies.length = 0 }
/** p50/p95 of recent external calls, for the diagnostics panel */
export function latencyStats(): { count: number; p50: number; p95: number; slow: number } {
  if (!latencies.length) return { count: 0, p50: 0, p95: 0, slow: 0 }
  const sorted = [...latencies].sort((a, b) => a - b)
  return {
    count: sorted.length,
    p50: Math.round(sorted[Math.floor(sorted.length * 0.5)]),
    p95: Math.round(sorted[Math.floor(sorted.length * 0.95)]),
    slow: sorted.filter((ms) => ms >= SLOW_REQUEST_MS).length,
  }
}

function newRequestId(): string {
  try {
    return globalThis.crypto?.randomUUID?.() ?? `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  } catch {
    return `req-${Date.now().toString(36)}`
  }
}

/** Retry-After may be seconds or an HTTP date; cap the wait so a bad server cannot hang the UI */
function retryAfterMs(headers: FetchResponse['headers'], now = Date.now()): number {
  const raw = headers?.get('Retry-After')
  if (!raw) return 0
  const seconds = Number(raw)
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(2000, seconds * 1000)
  const at = Date.parse(raw)
  return Number.isFinite(at) ? Math.min(2000, Math.max(0, at - now)) : 0
}

type Attempt = { response: FetchResponse | null; rateLimited: boolean; wait: number }

async function once(net: FetchLike, url: string, timeoutMs: number, init?: FetchInit): Promise<Attempt> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await net(url, { ...init, signal: controller.signal })
    if (response.status === 429) return { response, rateLimited: true, wait: retryAfterMs(response.headers) }
    if (!response.ok) return { response: null, rateLimited: false, wait: 0 }
    return { response, rateLimited: false, wait: 0 }
  } catch {
    return { response: null, rateLimited: false, wait: 0 }
  } finally {
    clearTimeout(timer)
  }
}

/** resolves to the payload, or to null for a refused, broken or hanging request */
export async function fetchJson(net: FetchLike, url: string, timeoutMs = DEFAULT_TIMEOUT, init?: FetchInit): Promise<unknown> {
  return (await fetchJsonDetailed(net, url, timeoutMs, init)).value
}

/**
 * One external call. Retries once only when the server explicitly asks via Retry-After;
 * a generic failure stays a single attempt because the user has a "try again" button.
 */
export async function fetchJsonDetailed(net: FetchLike, url: string, timeoutMs = DEFAULT_TIMEOUT, init?: FetchInit): Promise<FetchResult> {
  const started = Date.now()
  const requestId = newRequestId()

  let attempt = await once(net, url, timeoutMs, init)
  if (attempt.rateLimited) {
    rateLimitedCount += 1
    if (attempt.wait > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt.wait))
      attempt = await once(net, url, timeoutMs, init)
    }
  }

  let value: unknown = null
  if (attempt.response && !attempt.rateLimited) {
    try {
      value = await attempt.response.json()
    } catch {
      value = null
    }
  }
  const elapsedMs = Date.now() - started
  latencies.push(elapsedMs)
  if (latencies.length > 100) latencies.shift()
  return { value, rateLimited: attempt.rateLimited, elapsedMs, requestId, slow: elapsedMs >= SLOW_REQUEST_MS }
}
