/** A tiny bridge from the service worker listener to the React tree. */
type Listener = () => void
const listeners = new Set<Listener>()
let waiting: ServiceWorker | null = null
let reloading = false

export function onUpdate(fn: Listener): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

export function announceUpdate(): void {
  listeners.forEach((fn) => fn())
}

export function setWaitingWorker(worker: ServiceWorker | null): void {
  waiting = worker
}

export function applyUpdate(): void {
  if (!waiting) {
    window.location.reload()
    return
  }
  reloading = true
  waiting.postMessage({ type: 'SKIP_WAITING' })
}

export function onControllerChange(): void {
  if (reloading) window.location.reload()
}
