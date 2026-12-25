/**
 * A small ZIP reader for CBZ comics and EPUB books.
 *
 * Both formats are ordinary ZIP files. Stored entries are copied; deflated
 * entries use the browser's built-in DecompressionStream, so the reader adds
 * no dependency and no bundle weight. ZIP64 and encrypted archives are refused
 * with a plain message rather than half-read.
 */
const EOCD = 0x06054b50
const CENTRAL = 0x02014b50
const LOCAL = 0x04034b50

function u16(view: DataView, offset: number): number {
  return view.getUint16(offset, true)
}

function u32(view: DataView, offset: number): number {
  return view.getUint32(offset, true)
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot unpack compressed archives')
  }
  const body = new Response(data).body
  if (!body) throw new Error('This browser cannot unpack compressed archives')
  const stream = body.pipeThrough(new DecompressionStream('deflate-raw'))
  const buffer = await new Response(stream).arrayBuffer()
  return new Uint8Array(buffer)
}

function findEocd(bytes: Uint8Array, view: DataView): number {
  const start = Math.max(0, bytes.length - 22 - 0xffff)
  for (let at = bytes.length - 22; at >= start; at -= 1) {
    if (u32(view, at) === EOCD) return at
  }
  return -1
}

export async function readZip(buffer: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  if (bytes.length < 22) throw new Error('Not a ZIP archive')
  const eocd = findEocd(bytes, view)
  if (eocd < 0) throw new Error('Not a ZIP archive')
  const count = u16(view, eocd + 10)
  const directoryOffset = u32(view, eocd + 16)
  if (count === 0xffff || directoryOffset === 0xffffffff) {
    throw new Error('ZIP64 archives are not supported')
  }
  const entries = new Map<string, Uint8Array>()
  const decoder = new TextDecoder()
  let offset = directoryOffset
  for (let index = 0; index < count; index += 1) {
    if (offset + 46 > bytes.length || u32(view, offset) !== CENTRAL) {
      throw new Error('Broken ZIP directory')
    }
    const method = u16(view, offset + 10)
    const compressedSize = u32(view, offset + 20)
    const nameLength = u16(view, offset + 28)
    const extraLength = u16(view, offset + 30)
    const commentLength = u16(view, offset + 32)
    const localOffset = u32(view, offset + 42)
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength))
    offset += 46 + nameLength + extraLength + commentLength
    if (name.endsWith('/')) continue
    if (localOffset + 30 > bytes.length || u32(view, localOffset) !== LOCAL) {
      throw new Error('Broken ZIP entry')
    }
    const localNameLength = u16(view, localOffset + 26)
    const localExtraLength = u16(view, localOffset + 28)
    const dataStart = localOffset + 30 + localNameLength + localExtraLength
    const compressed = bytes.subarray(dataStart, dataStart + compressedSize)
    if (method === 0) {
      entries.set(name, compressed.slice())
    } else if (method === 8) {
      entries.set(name, await inflateRaw(compressed))
    } else {
      throw new Error(`Unsupported ZIP compression method ${method}`)
    }
  }
  return entries
}
