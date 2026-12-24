/**
 * An encrypted copy, made in the browser. The passphrase never leaves the tab
 * and is not stored: a lost passphrase means a lost backup, by design.
 */
export type Encrypted = { v: 1; salt: string; iv: string; data: string }

const bytes = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0))
const base64 = (value: Uint8Array) => btoa(Array.from(value, (byte) => String.fromCharCode(byte)).join(''))

async function keyFor(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) throw new Error('Web Crypto is unavailable')
  const material = await subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, material,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function encryptBackup(plain: string, passphrase: string): Promise<Encrypted> {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16))
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12))
  const key = await keyFor(passphrase, salt)
  const cipher = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain))
  return { v: 1, salt: base64(salt), iv: base64(iv), data: base64(new Uint8Array(cipher)) }
}

export async function decryptBackup(box: Encrypted, passphrase: string): Promise<string> {
  if (!box || box.v !== 1 || !box.salt || !box.iv || !box.data) throw new Error('Not an encrypted Memento backup')
  const salt = bytes(box.salt)
  const key = await keyFor(passphrase, salt)
  const plain = await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(box.iv) }, key, bytes(box.data))
  return new TextDecoder().decode(plain)
}

export type Diff = { added: string[]; removed: string[]; changed: string[] }

export function diffArchives(before: unknown, after: unknown): Diff {
  const read = (raw: unknown): { id: string; body: string }[] => {
    const bag = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
    const list = Array.isArray(bag.items) ? bag.items : []
    return list.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
      .map((item) => ({ id: String(item.id ?? ''), body: JSON.stringify(item) }))
  }
  const oldItems = read(before)
  const newItems = read(after)
  const oldMap = new Map(oldItems.map((item) => [item.id, item.body]))
  const newMap = new Map(newItems.map((item) => [item.id, item.body]))
  return {
    added: newItems.filter((item) => !oldMap.has(item.id)).map((item) => item.id),
    removed: oldItems.filter((item) => !newMap.has(item.id)).map((item) => item.id),
    changed: newItems.filter((item) => oldMap.has(item.id) && oldMap.get(item.id) !== item.body).map((item) => item.id),
  }
}
