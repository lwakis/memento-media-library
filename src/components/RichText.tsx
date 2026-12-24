import { inlineMarkdown } from '../lib/markdown'
import type { Item } from '../types'

/** Notes keep their small formatting: **bold**, *italic*, `code` and [[links to an object]]. */
export function RichText({ text, items = [], onOpen }: { text: string; items?: Item[]; onOpen?: (item: Item) => void }) {
  const pieces = inlineMarkdown(text)
  return (
    <span className="rich-text">
      {pieces.map((piece, index) => {
        if (piece.style === 'bold') return <strong key={index}>{piece.text}</strong>
        if (piece.style === 'italic') return <em key={index}>{piece.text}</em>
        if (piece.style === 'code') return <code key={index}>{piece.text}</code>
        if (piece.style === 'reference') {
          const target = items.find((item) => item.title.toLowerCase() === piece.text.toLowerCase())
          if (target && onOpen) {
            return <button type="button" key={index} className="rich-ref" onClick={() => onOpen(target)}>{piece.text}</button>
          }
          return <span key={index} className="rich-ref missing">{piece.text}</span>
        }
        return <span key={index}>{piece.text}</span>
      })}
    </span>
  )
}
