import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = process.cwd()
const read = (f) => readFileSync(resolve(root, f), 'utf8')
const files = [
  'README.md', 'README.ru.md', 'CONTRIBUTING.md', 'CHANGELOG.md', 'KNOWN_ISSUES.md', '.env.example',
  'LICENSE', 'THIRD-PARTY.md',
  'docs/voice.md', 'docs/design-system.md', 'docs/brand.md', 'docs/faq.md', 'docs/faq.ru.md', 'docs/privacy.md', 'docs/privacy.ru.md',
  'docs/architecture.md', 'docs/data-model.md', 'docs/api.md', 'docs/user-guide.md', 'docs/user-guide.ru.md',
  'docs/decision-log.md', 'docs/environments.md', 'docs/configuration.md', 'docs/deployment.md',
  'docs/release-process.md', 'docs/test-data.md', 'docs/adr/README.md', 'docs/runbooks/README.md',
  'docs/lifecycle-calendar.md', 'docs/owner-registry.md', 'docs/retention.md',
  'docs/performance.md', 'docs/browser-support.md',
  'public/docs/index.md', 'public/docs/faq.md', 'public/docs/faq.ru.md',
  'public/docs/privacy.md', 'public/docs/privacy.ru.md', 'public/licenses.txt', 'netlify.toml',
  'scripts/bundle-budget.mjs', 'scripts/docs-html.mjs', 'e2e/performance.spec.ts',
  'docs/runbooks/missed-deadline.md', 'docs/runbooks/certificate-expiry.md',
]
const adrs = ['0001-local-storage-only', '0002-hash-routing', '0003-lazy-room-chunk', '0004-no-animation-library',
  '0005-atmosphere-mode', '0006-no-major-upgrades', '0007-export-instead-of-sync',
  '0008-room-chunk-budget', '0009-csr-only', '0010-no-rum']
const runbooks = ['data-loss', 'room-chunk-failure', 'webgl-fallback', 'offline', 'browser-storage-disabled',
  'migration-to-new-device', 'release-rollback', 'missed-deadline', 'certificate-expiry']
files.push(...adrs.map((n) => `docs/adr/${n}.md`), ...runbooks.map((n) => `docs/runbooks/${n}.md`))

const missing = files.filter((f) => !existsSync(resolve(root, f)))
const stale = ['397 KB', '437 KB', '121 KB gzip', '133 KB gzip', 'twenty-nine suites', 'three ways to sort',
  'no GPU in CI', '38 suites', '35 suites', '430+ interface strings', 'Full English/Russian interface dictionary',
  'no schema version or migration yet', 'All 17 `memento-*` keys']
  .filter((needle) => ['README.md', 'CONTRIBUTING.md', 'CHANGELOG.md', 'KNOWN_ISSUES.md', 'docs/decision-log.md']
    .some((f) => existsSync(resolve(root, f)) && read(f).includes(needle)))

/* public/docs/* are the copies served from the app; they must match their sources */
const copies = [
  ['public/docs/user-guide.md', 'docs/user-guide.md'],
  ['public/docs/user-guide.ru.md', 'docs/user-guide.ru.md'],
  ['public/docs/faq.md', 'docs/faq.md'],
  ['public/docs/faq.ru.md', 'docs/faq.ru.md'],
  ['public/docs/privacy.md', 'docs/privacy.md'],
  ['public/docs/privacy.ru.md', 'docs/privacy.ru.md'],
  ['public/docs/changelog.md', 'CHANGELOG.md'],
  ['public/docs/known-issues.md', 'KNOWN_ISSUES.md'],
  ['public/docs/performance.md', 'docs/performance.md'],
  ['public/docs/browser-support.md', 'docs/browser-support.md'],
  ['public/docs/data-model.md', 'docs/data-model.md'],
]
const diverged = copies.filter(([copy, source]) => !existsSync(resolve(root, copy)) || !existsSync(resolve(root, source)) || read(copy) !== read(source)).map(([copy]) => copy)

/* a button name quoted in user documentation has to exist in the dictionary */
const pairs = Array.from(read('src/lib/i18n.ru.ts').matchAll(/^  \"((?:[^\"\\\\]|\\\\.)*)\": \"((?:[^\"\\\\]|\\\\.)*)\",$/gm), (m) => [m[1], m[2]])
const dict = new Set(pairs.flat())
const labelDocs = ['docs/user-guide.md', 'docs/user-guide.ru.md', 'public/docs/faq.md', 'public/docs/faq.ru.md',
  'public/docs/privacy.md', 'public/docs/privacy.ru.md']
const technical = new Set(['Ctrl K', 'Esc', 'BarcodeDetector', 'JSON', 'CSV', 'ISBN', 'Memento'])
const quoted = new Set()
for (const f of labelDocs) {
  for (const match of read(f).matchAll(/`([^`\n]+)`/g)) {
    const label = match[1].replace(/^\+\s*/, '')
    if (/^[A-ZА-Я][A-Za-zА-Яа-я0-9 '’…—-]{2,}$/u.test(label) && !technical.has(label)) quoted.add(label)
  }
}
const unknownLabels = Array.from(quoted).filter((label) => !dict.has(label))
const critical = ['Clear local data', 'Replace library', 'Merge instead', 'Restore latest snapshot', 'Empty trash',
  'Rated 5★', 'Interface language', 'Go to the shelves', 'Export a copy first', 'Mark finished']
const missingLabels = critical.filter((label) => !dict.has(label))

const sw = resolve(root, 'dist/sw.js')
const unstamped = existsSync(sw) && readFileSync(sw, 'utf8').includes('__BUILD_ID__')

const problems = []
if (missing.length) problems.push(`Missing documentation: ${missing.join(', ')}`)
if (stale.length) problems.push(`Stale claims: ${stale.join(', ')}`)
if (diverged.length) problems.push(`Public docs diverge from sources: ${diverged.join(', ')}`)
if (unknownLabels.length) problems.push(`Backticked UI labels missing from the dictionary: ${unknownLabels.join(', ')}`)
if (missingLabels.length) problems.push(`Critical labels missing from the dictionary: ${missingLabels.join(', ')}`)
if (unstamped) problems.push('dist/sw.js still contains the __BUILD_ID__ placeholder')
if (problems.length) {
  problems.forEach((p) => console.error(p))
  process.exit(1)
}
console.log(`Documentation check passed: ${files.length} files, ${copies.length} copies in sync, ${quoted.size} quoted labels known, SW stamped.`)
