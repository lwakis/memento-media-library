import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseEpub, resolveZipPath, sanitizeEpubHtml } from '../lib/epub'
import { makeZip } from '../test/zip'

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

const container = (path = 'OEBPS/content.opf') => `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="${path}" media-type="application/oebps-package+xml"/></rootfiles></container>`

const opf = (body: string) => `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Test Book</dc:title><dc:creator>Ada</dc:creator></metadata>${body}</package>`

const chapter = (body: string) => `<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>${body}</body></html>`

function stubBlobs() {
  const create = vi.fn((_blob: Blob) => `blob:asset-${create.mock.calls.length}`)
  const revoke = vi.fn()
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: create })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revoke })
  return { create, revoke }
}

describe('the EPUB reader', () => {
  it('reads metadata, spine chapters, sanitises html and rewrites local images', async () => {
    const { create, revoke } = stubBlobs()
    const zip = await makeZip([
      { name: 'META-INF/CONTAINER.XML', data: container('oebps/content.opf') },
      { name: 'OEBPS/CONTENT.OPF', data: opf('<manifest><item id="ch1" href="chapters/ch1.xhtml" media-type="application/xhtml+xml"/><item id="ch2" href="chapters/ch2.xhtml" media-type="application/xhtml+xml"/><item id="css" href="style.css" media-type="text/css"/><item id="missing" href="chapters/missing.xhtml" media-type="application/xhtml+xml"/><item id="empty" href="chapters/empty.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="ch1"/><itemref idref="css"/><itemref idref="missing"/><itemref idref="empty"/><itemref idref="ch2"/></spine>') },
      { name: 'OEBPS/chapters/ch1.xhtml', data: chapter('<h1>Chapter One</h1><p onclick="evil()">Hello <a href="javascript:evil()">link</a></p><script>alert(1)</script><iframe src="x"></iframe><form><input></form><img src="../images/pic.png" srcset="x 2x"/><img src="missing.png"/>') },
      { name: 'OEBPS/chapters/ch2.xhtml', data: chapter('<p>Second chapter</p>') },
      { name: 'OEBPS/chapters/empty.xhtml', data: chapter('   ') },
      { name: 'OEBPS/images/pic.png', data: 'png' },
    ])
    const book = await parseEpub(zip)
    expect(book.title).toBe('Test Book')
    expect(book.author).toBe('Ada')
    expect(book.chapters).toHaveLength(2)
    expect(book.chapters[0].title).toBe('Chapter One')
    expect(book.chapters[0].html).toContain('Hello')
    expect(book.chapters[0].html).not.toContain('script')
    expect(book.chapters[0].html).not.toContain('onclick')
    expect(book.chapters[0].html).not.toContain('javascript:')
    expect(book.chapters[0].html).not.toContain('iframe')
    expect(book.chapters[0].html).not.toContain('srcset')
    expect(book.chapters[0].html).toContain('src="blob:asset-1"')
    expect(book.chapters[0].html).not.toContain('missing.png')
    expect(book.chapters[1].title).toBe('Chapter 2')
    expect(book.urls).toEqual(['blob:asset-1'])
    expect(create).toHaveBeenCalledOnce()
    expect(revoke).not.toHaveBeenCalled()
  })

  it('falls back to a plain title and an untitled book', async () => {
    stubBlobs()
    const zip = await makeZip([
      { name: 'META-INF/container.xml', data: container() },
      { name: 'OEBPS/content.opf', data: '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf"><metadata><title>Plain Title</title></metadata><manifest><item id="ch" href="ch.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="ch"/></spine></package>' },
      { name: 'OEBPS/ch.xhtml', data: chapter('<p>Text</p>') },
    ])
    expect((await parseEpub(zip)).title).toBe('Plain Title')
    const untitled = await makeZip([
      { name: 'META-INF/container.xml', data: container() },
      { name: 'OEBPS/content.opf', data: '<?xml version="1.0"?><package><metadata/><manifest><item id="ch" href="ch.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="ch"/></spine></package>' },
      { name: 'OEBPS/ch.xhtml', data: chapter('<p>Text</p>') },
    ])
    expect((await parseEpub(untitled)).title).toBe('Untitled')
  })

  it('resolves relative paths and sanitises a fragment on its own', () => {
    expect(resolveZipPath('OEBPS/content.opf', '../images/pic.png?x=1#top')).toBe('images/pic.png')
    expect(resolveZipPath('OEBPS/content.opf', './chapters/ch1.xhtml')).toBe('OEBPS/chapters/ch1.xhtml')
    expect(resolveZipPath('OEBPS/content.opf', '%E0%A4%A')).toBe('OEBPS/%E0%A4%A')
    const urls: string[] = []
    const clean = sanitizeEpubHtml('<html><body><h2>Title</h2><p>Body</p></body></html>', 'a.xhtml', new Map(), urls)
    expect(clean.title).toBe('Title')
    expect(clean.html).toContain('Body')
    expect(urls).toEqual([])
  })

  it('explains every broken package', async () => {
    await expect(parseEpub(await makeZip([{ name: 'a.txt', data: 'x' }]))).rejects.toThrow('This EPUB has no container.xml')
    await expect(parseEpub(await makeZip([{ name: 'META-INF/container.xml', data: '<container' }]))).rejects.toThrow('Broken EPUB metadata')
    await expect(parseEpub(await makeZip([{ name: 'META-INF/container.xml', data: '<container><rootfiles><rootfile/></rootfiles></container>' }]))).rejects.toThrow('This EPUB has no package document')
    await expect(parseEpub(await makeZip([{ name: 'META-INF/container.xml', data: container('missing.opf') }]))).rejects.toThrow('This EPUB package is missing')
    await expect(parseEpub(await makeZip([
      { name: 'META-INF/container.xml', data: container() },
      { name: 'OEBPS/content.opf', data: opf('<manifest/><spine/>') },
    ]))).rejects.toThrow('This EPUB has no chapters')
    await expect(parseEpub(await makeZip([
      { name: 'META-INF/container.xml', data: container() },
      { name: 'OEBPS/content.opf', data: opf('<manifest/><spine><itemref idref="gone"/></spine>') },
    ]))).rejects.toThrow('This EPUB has no readable chapters')
  })


  it('reads an EPUB3 navigation document and rewrites internal links', async () => {
    stubBlobs()
    const zip = await makeZip([
      { name: 'META-INF/container.xml', data: container() },
      { name: 'OEBPS/content.opf', data: opf('<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ch1" href="chapters/ch1.xhtml" media-type="application/xhtml+xml"/><item id="ch2" href="chapters/ch2.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="ch1"/><itemref idref="ch2"/></spine>') },
      { name: 'OEBPS/nav.xhtml', data: '<html><body><nav epub:type="toc"><ol><li><a href="chapters/ch1.xhtml">One</a></li><li><a href="chapters/ch2.xhtml#start">Two</a></li></ol></nav></body></html>' },
      { name: 'OEBPS/chapters/ch1.xhtml', data: chapter('<h1>One</h1><p><a href="ch2.xhtml">next</a></p>') },
      { name: 'OEBPS/chapters/ch2.xhtml', data: chapter('<h1>Two</h1><p>End</p>') },
    ])
    const book = await parseEpub(zip)
    expect(book.toc).toEqual([{ title: 'One', chapterIndex: 0 }, { title: 'Two', chapterIndex: 1 }])
    expect(book.chapters[0].path).toBe('OEBPS/chapters/ch1.xhtml')
    expect(book.chapters[0].html).toContain('data-epub-target="OEBPS/chapters/ch2.xhtml"')
    expect(book.chapters[0].html).toContain('href="#"')
  })

  it('falls back to an EPUB2 NCX table of contents', async () => {
    stubBlobs()
    const zip = await makeZip([
      { name: 'META-INF/container.xml', data: container() },
      { name: 'OEBPS/content.opf', data: opf('<manifest><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/><item id="ch2" href="ch2.xhtml" media-type="application/xhtml+xml"/></manifest><spine toc="ncx"><itemref idref="ch1"/><itemref idref="ch2"/></spine>') },
      { name: 'OEBPS/toc.ncx', data: '<ncx><navMap><navPoint id="p1"><navLabel><text>First</text></navLabel><content src="ch1.xhtml"/></navPoint><navPoint id="p2"><navLabel><text>Second</text></navLabel><content src="ch2.xhtml#top"/></navPoint></navMap></ncx>' },
      { name: 'OEBPS/ch1.xhtml', data: chapter('<p>One</p>') },
      { name: 'OEBPS/ch2.xhtml', data: chapter('<p>Two</p>') },
    ])
    const book = await parseEpub(zip)
    expect(book.toc).toEqual([{ title: 'First', chapterIndex: 0 }, { title: 'Second', chapterIndex: 1 }])
  })

  it('falls back to chapter titles when no table of contents exists', async () => {
    stubBlobs()
    const zip = await makeZip([
      { name: 'META-INF/container.xml', data: container() },
      { name: 'OEBPS/content.opf', data: opf('<manifest><item id="ch" href="ch.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="ch"/></spine>') },
      { name: 'OEBPS/ch.xhtml', data: chapter('<h1>Only</h1><p>Text</p>') },
    ])
    const book = await parseEpub(zip)
    expect(book.toc).toEqual([{ title: 'Only', chapterIndex: 0 }])
  })

  it('revokes images it already made when a later chapter fails', async () => {
    const create = vi.fn()
      .mockReturnValueOnce('blob:first')
      .mockImplementationOnce(() => { throw new Error('no blob url') })
    const revoke = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: create })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revoke })
    const zip = await makeZip([
      { name: 'META-INF/container.xml', data: container() },
      { name: 'OEBPS/content.opf', data: opf('<manifest><item id="ch" href="ch.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="ch"/></spine>') },
      { name: 'OEBPS/ch.xhtml', data: chapter('<img src="1.png"/><img src="2.png"/>') },
      { name: 'OEBPS/1.png', data: 'one' },
      { name: 'OEBPS/2.png', data: 'two' },
    ])
    await expect(parseEpub(zip)).rejects.toThrow('no blob url')
    expect(revoke).toHaveBeenCalledWith('blob:first')
  })
})
