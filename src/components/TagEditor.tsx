import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import type { Item } from '../types'
import { addTag, removeTag, tagSuggestions } from '../lib/tags'
import { t } from '../lib/i18n'

export function TagEditor({ tags = [], onChange, library = [] }: { tags?: string[]; onChange: (next: string[]) => void; library?: Item[] }) {
  const [value, setValue] = useState('')
  const suggestions = tagSuggestions(library, tags, 4)

  const commit = (raw: string) => {
    const next = addTag(tags, raw)
    if (next !== tags) onChange(next)
    setValue('')
  }

  return (
    <div className="tag-editor">
      <div className="tag-row">
        {tags.map((tag) => (
          <span className="tag-chip" key={tag}>
            {tag}
            <button type="button" aria-label={`${t('Remove tag')} ${tag}`} onClick={() => onChange(removeTag(tags, tag))}>
              <X size={12} />
            </button>
          </span>
        ))}
        <label className="tag-input">
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ',') {
                event.preventDefault()
                commit(value)
              }
            }}
            placeholder={tags.length ? t('Another tag…') : t('Add a tag — press Enter')}
            aria-label={t('Add a tag')}
          />
          {value.trim() && (
            <button type="button" aria-label={t('Save tag')} onClick={() => commit(value)}>
              <Plus size={12} />
            </button>
          )}
        </label>
      </div>
      {suggestions.length > 0 && (
        <div className="tag-suggestions">
          <span>{t('USED ELSEWHERE')}</span>
          {suggestions.map((tag) => (
            <button type="button" key={tag} aria-label={`${t('Add tag')} ${tag}`} onClick={() => commit(tag)}>
              + {tag}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
