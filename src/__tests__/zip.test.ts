import { afterEach, describe, expect, it, vi } from 'vitest'
import { readZip } from '../lib/zip'
import { makeZip } from '../test/zip'

afterEach(() => { vi.unstubAllGlobals() })

const text = (data: Uint8Array | undefined) => new TextDecoder().decode(data)

describe('the ZIP reader', () => {
  it('reads stored and deflated entries and skips folders', async () => {
    const zip = await makeZip([
      { name: 'folder/', data: '' },
      { name: 'hello.txt', data: 'hello' },
      { name: 'packed.txt', data: 'packed words', method: 8 },
    ])
    const entries = await readZip(zip)
    expect(Array.from(entries.keys())).toEqual(['hello.txt', 'packed.txt'])
    expect(text(entries.get('hello.txt'))).toBe('hello')
    expect(text(entries.get('packed.txt'))).toBe('packed words')
  })

  it('refuses a short or non-zip buffer', async () => {
    await expect(readZip(new ArrayBuffer(4))).rejects.toThrow('Not a ZIP archive')
    await expect(readZip(new ArrayBuffer(30))).rejects.toThrow('Not a ZIP archive')
  })

  it('refuses ZIP64, a broken directory and a broken entry', async () => {
    const zip64 = new ArrayBuffer(22)
    const v64 = new DataView(zip64)
    v64.setUint32(0, 0x06054b50, true)
    v64.setUint16(10, 0xffff, true)
    await expect(readZip(zip64)).rejects.toThrow('ZIP64 archives are not supported')

    const brokenDir = new ArrayBuffer(22)
    const vd = new DataView(brokenDir)
    vd.setUint32(0, 0x06054b50, true)
    vd.setUint16(10, 1, true)
    vd.setUint32(16, 0, true)
    await expect(readZip(brokenDir)).rejects.toThrow('Broken ZIP directory')

    const zip = await makeZip([{ name: 'a.txt', data: 'a' }])
    new Uint8Array(zip)[0] = 0
    await expect(readZip(zip)).rejects.toThrow('Broken ZIP entry')
  })

  it('refuses an unsupported compression method and a missing decompressor', async () => {
    const zip = await makeZip([{ name: 'a.txt', data: 'a' }])
    const bytes = new Uint8Array(zip)
    const view = new DataView(zip)
    for (let at = 0; at <= bytes.length - 4; at += 1) {
      if (view.getUint32(at, true) === 0x02014b50) {
        view.setUint16(at + 10, 99, true)
        break
      }
    }
    await expect(readZip(zip)).rejects.toThrow('Unsupported ZIP compression method 99')

    const packed = await makeZip([{ name: 'a.txt', data: 'a', method: 8 }])
    vi.stubGlobal('DecompressionStream', undefined)
    await expect(readZip(packed)).rejects.toThrow('This browser cannot unpack compressed archives')
  })
})
