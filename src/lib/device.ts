/** Small device hints. All optional APIs degrade to "unknown", never to a crash. */

type Connection = { saveData?: boolean; effectiveType?: string }

export function networkInfo(): { saveData: boolean; effectiveType: string } {
  try {
    const c = (navigator as Navigator & { connection?: Connection }).connection
    return { saveData: !!c?.saveData, effectiveType: c?.effectiveType || 'unknown' }
  } catch {
    return { saveData: false, effectiveType: 'unknown' }
  }
}

/** true when the browser asks us to save data, or reports a 2G-class link */
export function needsLiteImages(): boolean {
  const { saveData, effectiveType } = networkInfo()
  return saveData || effectiveType === 'slow-2g' || effectiveType === '2g'
}

/** a conservative hint for dropping postprocessing and shadows in the room */
export function lowPowerDevice(): boolean {
  try {
    const cores = (navigator as Navigator & { hardwareConcurrency?: number }).hardwareConcurrency
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
    return (typeof cores === 'number' && cores > 0 && cores <= 4) || (typeof memory === 'number' && memory > 0 && memory <= 4)
  } catch {
    return false
  }
}
