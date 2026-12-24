/** Files handed to the app by the operating system — the same archive, just opened directly. */
export function isArchiveFile(name: string): boolean {
  return /\.(json|memento)$/i.test((name ?? '').trim())
}

export function archiveNameOf(name: string): string {
  const safe = (name ?? '').trim().replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80)
  return safe || 'memento-archive'
}

export async function readHandedFile(file: { text: () => Promise<string>; name?: string }): Promise<{ name: string; text: string } | null> {
  if (!file || !isArchiveFile(file.name ?? '')) return null
  try {
    const text = await file.text()
    return { name: archiveNameOf(file.name ?? 'memento-archive.json'), text }
  } catch {
    return null
  }
}
