import { isImageName, mimeForName, naturalCompare } from './media'
import { readZip } from './zip'

export type ComicPage = { name: string; url: string }
export type ComicBook = { pages: ComicPage[]; urls: string[] }

/** turn a CBZ/ZIP of images into ordered pages, skipping folders and hidden files */
export async function parseComicArchive(buffer: ArrayBuffer): Promise<ComicBook> {
  const entries = await readZip(buffer)
  const names = Array.from(entries.keys())
    .filter((name) => !name.startsWith('__MACOSX/') && !name.split('/').some((part) => part.startsWith('.')))
    .filter((name) => isImageName(name))
    .sort(naturalCompare)
  if (!names.length) throw new Error('No images found in this archive')
  const urls: string[] = []
  const pages: ComicPage[] = []
  try {
    for (const name of names) {
      const data = entries.get(name)!
      const blob = new Blob([data], { type: mimeForName(name) || 'image/jpeg' })
      const url = URL.createObjectURL(blob)
      urls.push(url)
      pages.push({ name: name.split('/').pop() || name, url })
    }
  } catch (error) {
    urls.forEach((url) => URL.revokeObjectURL(url))
    throw error
  }
  return { pages, urls }
}
