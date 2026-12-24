/** A typo should not hide an object. Kept tiny and dependency-free. */
function distance(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length || !b.length) return Math.max(a.length, b.length)
  /* optimal string alignment: an adjacent swap ("duen" → "dune") costs one edit, not two */
  const grid: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = 0; i <= a.length; i += 1) grid[i][0] = i
  for (let j = 0; j <= b.length; j += 1) grid[0][j] = j
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      grid[i][j] = Math.min(grid[i - 1][j] + 1, grid[i][j - 1] + 1, grid[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        grid[i][j] = Math.min(grid[i][j], grid[i - 2][j - 2] + 1)
      }
    }
  }
  return grid[a.length][b.length]
}

export function fuzzyScore(haystack: string, needle: string): number {
  const text = (haystack ?? '').toLowerCase()
  const query = (needle ?? '').trim().toLowerCase()
  if (!query) return 0
  if (text.includes(query)) return 100 - text.indexOf(query)
  const words = text.split(/\W+/).filter(Boolean)
  let best = 0
  for (const word of words) {
    /* short words get one edit only — two edits on four letters is a different word */
    const tolerance = word.length >= 7 ? 2 : 1
    if (Math.abs(word.length - query.length) > tolerance) continue
    const d = distance(word, query)
    if (d <= tolerance) best = Math.max(best, 60 - d * 10 - (word.length - query.length) * 2)
  }
  return best
}

export function fuzzyFields(fields: string[], query: string): number {
  return Math.max(0, ...fields.filter(Boolean).map((field) => fuzzyScore(field, query)))
}
