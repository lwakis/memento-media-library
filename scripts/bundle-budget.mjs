import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

/* Keep the browser payload honest. Budgets are gzip bytes of the shipped JS/CSS. */
const BUDGETS = [
  { name: 'shell (index)', pattern: /^index-.*\.js$/, gzip: 170 * 1024 },
  { name: 'room/libraries', pattern: /^(three|postprocessing|Room3D)-.*\.js$/, gzip: 320 * 1024, each: true },
  { name: 'css', pattern: /^index-.*\.css$/, gzip: 30 * 1024 },
]

const dir = resolve(process.cwd(), 'dist/assets')
let failed = false
try {
  const files = readdirSync(dir)
  for (const budget of BUDGETS) {
    const matched = files.filter((f) => budget.pattern.test(f))
    if (!matched.length) continue
    for (const file of budget.each ? matched : [matched[0]]) {
      const size = gzipSync(readFileSync(resolve(dir, file))).length
      const ok = size <= budget.gzip
      console.log(`${ok ? 'OK  ' : 'FAIL'} ${budget.name.padEnd(18)} ${file.padEnd(36)} ${(size / 1024).toFixed(1)} / ${(budget.gzip / 1024).toFixed(1)} KiB gzip`)
      if (!ok) failed = true
    }
  }
} catch {
  console.error('bundle budget: no dist/assets found — run npm run build first')
  process.exitCode = 1
}
if (failed) process.exitCode = 1
