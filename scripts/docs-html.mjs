/**
 * Turn the public Markdown pages into readable HTML for the built app.
 * No runtime dependency: the docs need headings, lists, tables and links — not a CMS.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = process.cwd()
const source = resolve(root, 'public/docs')
const out = resolve(root, 'dist/docs')
if (!readdirSync(source).length) process.exit(0)
mkdirSync(out, { recursive: true })
const pages = readdirSync(source).filter((name) => name.endsWith('.md'))
const pageSet = new Set(pages.map((name) => name.replace(/\.md$/, '.html')))
const linkMap = {
  '../KNOWN_ISSUES.md': 'known-issues.html',
  'KNOWN_ISSUES.md': 'known-issues.html',
  '../CHANGELOG.md': 'changelog.html',
  '../data-model.md': 'data-model.html',
  'docs/data-model.md': 'data-model.html',
  '../THIRD-PARTY.md': '../licenses.txt',
  '../public/licenses.txt': '../licenses.txt',
  '../../licenses.txt': '../licenses.txt',
  'http://localhost:5173/#/about': '../#/about',
}
const resolveLink = (href) => {
  if (linkMap[href]) return linkMap[href]
  const mapped = href.replace(/^\.\.\/public\/docs\//, '').replace(/\.md(?=#|$)/, '.html')
  if (/^(https?:|#|mailto:)/.test(mapped)) return mapped
  if (mapped.startsWith('../#')) return mapped
  if (mapped === '../licenses.txt') return mapped
  const [path, hash] = mapped.split('#')
  if (!pageSet.has(path)) return null
  return hash ? `${path}#${hash}` : path
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const inline = (s) => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, href) => {
    const clean = resolveLink(href)
    return clean ? `<a href="${clean}">${text}</a>` : text
  })

function render(md) {
  const lines = md.split('\n')
  const html = []
  let list = ''
  let table = false
  const closeList = () => { if (list) { html.push(`</${list}>`); list = '' } }
  const closeTable = () => { if (table) { html.push('</tbody></table>'); table = false } }
  for (const raw of lines) {
    const line = raw.trimEnd()
    if (/^\|/.test(line)) {
      closeList()
      const cells = line.split('|').slice(1, -1).map((cell) => cell.trim())
      if (!table) {
        html.push('<table><thead><tr>' + cells.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>')
        table = true
      } else if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) {
        html.push('<tr>' + cells.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>')
      }
      continue
    }
    closeTable()
    const heading = /^(#{1,4})\s+(.*)$/.exec(line)
    if (heading) {
      closeList()
      const level = heading[1].length
      html.push(`<h${level}>${inline(heading[2])}</h${level}>`)
      continue
    }
    if (/^[-*]\s+/.test(line)) {
      if (list !== 'ul') { closeList(); html.push('<ul>'); list = 'ul' }
      html.push(`<li>${inline(line.replace(/^[-*]\s+/, ''))}</li>`)
      continue
    }
    if (/^\d+\.\s+/.test(line)) {
      if (list !== 'ol') { closeList(); html.push('<ol>'); list = 'ol' }
      html.push(`<li>${inline(line.replace(/^\d+\.\s+/, ''))}</li>`)
      continue
    }
    if (!line) { closeList(); continue }
    closeList()
    html.push(`<p>${inline(line)}</p>`)
  }
  closeList(); closeTable()
  return html.join('\n')
}

const css = `
:root { color-scheme: light dark; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; line-height: 1.6; }
body { max-width: 760px; margin: 2.5rem auto; padding: 0 1.25rem 4rem; color: #2f2a23; background: #faf7f1; }
a { color: #8a5a2b; } h1, h2, h3 { font-family: Georgia, serif; line-height: 1.25; }
h1 { font-size: 2rem; } h2 { margin-top: 2rem; font-size: 1.4rem; }
code { background: #eee6d8; padding: .1rem .35rem; border-radius: 4px; font-size: .9em; }
table { border-collapse: collapse; width: 100%; margin: 1rem 0; font-size: .92rem; }
th, td { border: 1px solid #d8cbb6; padding: .5rem .65rem; text-align: left; vertical-align: top; }
th { background: #f1e8d9; }
@media (prefers-color-scheme: dark) { body { background: #1e1b17; color: #eee6d8; } code { background: #322c24; } th { background: #2c261f; } th, td { border-color: #453c31; } }
`

const broken = []
for (const name of pages) {
  const md = readFileSync(resolve(source, name), 'utf8')
  const title = (/^#\s+(.*)$/m.exec(md) || [, name])[1]
  const html = `<!doctype html><html lang="${name.includes('.ru.') ? 'ru' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Memento documentation</title><style>${css}</style></head><body><nav><a href="index.html">Documentation</a></nav>${render(md)}</body></html>\n`
  writeFileSync(resolve(out, name.replace(/\.md$/, '.html')), html)
}
copyFileSync(resolve(root, 'public/licenses.txt'), resolve(root, 'dist/licenses.txt'))
for (const name of pages) {
  const html = readFileSync(resolve(out, name.replace(/\.md$/, '.html')), 'utf8')
  for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
    if (/^(https?:|#|mailto:)/.test(href)) continue
    const target = href.split('#')[0]
    if (!target) continue
    if (!existsSync(resolve(out, target))) broken.push(`${name} -> ${href}`)
  }
}
if (broken.length) {
  console.error(`Broken documentation links:\n${broken.join('\n')}`)
  process.exit(1)
}
console.log(`Built ${pages.length} documentation pages and licenses.txt`)
