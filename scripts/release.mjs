import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const root = process.cwd()
const version = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).version
const dist = resolve(root, 'dist')
if (!existsSync(resolve(dist, 'index.html'))) {
  console.error('No production build found. Run npm run build first.')
  process.exit(1)
}
execFileSync('node', [resolve(root, 'scripts/docs-html.mjs')], { cwd: root, stdio: 'inherit' })
const name = `memento-v${version}.zip`
const archive = resolve(dist, name)
execFileSync('zip', ['-rq', archive, '.', '-x', '*.zip', '*.sha256'], { cwd: dist, stdio: 'inherit' })
const digest = createHash('sha256').update(readFileSync(archive)).digest('hex')
writeFileSync(`${archive}.sha256`, `${digest}  ${name}\n`)
console.log(`Archive: ${archive}\nSHA256: ${digest}`)
