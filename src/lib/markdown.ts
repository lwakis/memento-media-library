/** Tiny, safe inline formatting: no HTML, no attributes, no surprises. */
export type Piece = { text: string; style: 'plain' | 'bold' | 'italic' | 'code' | 'reference' }

export function inlineMarkdown(text: string): Piece[] {
  const source = text ?? ''
  const pieces: Piece[] = []
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[\[[^\]]+\]\])/g
  let cursor = 0
  for (const match of source.matchAll(pattern)) {
    const at = match.index ?? 0
    if (at > cursor) pieces.push({ text: source.slice(cursor, at), style: 'plain' })
    const token = match[0]
    if (token.startsWith('**')) pieces.push({ text: token.slice(2, -2), style: 'bold' })
    else if (token.startsWith('`')) pieces.push({ text: token.slice(1, -1), style: 'code' })
    else if (token.startsWith('[[')) pieces.push({ text: token.slice(2, -2), style: 'reference' })
    else pieces.push({ text: token.slice(1, -1), style: 'italic' })
    cursor = at + token.length
  }
  if (cursor < source.length) pieces.push({ text: source.slice(cursor), style: 'plain' })
  return pieces
}

export function referencedTitles(text: string): string[] {
  return inlineMarkdown(text).filter((piece) => piece.style === 'reference').map((piece) => piece.text.trim())
}
