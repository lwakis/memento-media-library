import { useState } from 'react'
import type { Item } from '../types'
import { goalProgress, READING_KINDS, type Goal } from '../lib/goal'
import { finishStreak } from '../lib/streak'
import { t } from '../lib/i18n'

/** a year's worth of reading, as one quiet line — set here, seen on Home */
export function GoalCard({ items, goal, onSave, focusedMinutes = 0 }: { items: Item[]; goal: Goal; onSave: (goal: Goal) => void; focusedMinutes?: number }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(String(goal.books))
  const [pages, setPages] = useState(String(goal.pages ?? 0))
  const [minutes, setMinutes] = useState(String(goal.minutes ?? 0))
  const [series, setSeries] = useState(String(goal.series ?? 0))
  const [kinds, setKinds] = useState<string[]>(goal.kinds ?? READING_KINDS)
  const progress = goalProgress(items, goal, focusedMinutes)
  const streak = finishStreak(items)

  const save = () => {
    const books = Number(value)
    if (Number.isFinite(books) && books > 0) {
      onSave({
        year: goal.year,
        books: Math.min(999, Math.round(books)),
        pages: Math.max(0, Math.round(Number(pages) || 0)),
        minutes: Math.max(0, Math.round(Number(minutes) || 0)),
        series: Math.max(0, Math.round(Number(series) || 0)),
        kinds: kinds.length ? kinds : READING_KINDS,
      })
    }
    setEditing(false)
  }

  const toggleKind = (kind: string) => setKinds((current) => current.includes(kind) ? current.filter((k) => k !== kind) : [...current, kind])

  return (
    <section className="goal-card">
      <div className="goal-head">
        <div>
          <div className="eyebrow">{goal.year} {t('READING GOAL')}</div>
          <h2>
            {progress.done} {t('of')} {progress.target} <em>{t('books')}</em>
          </h2>
        </div>
        {editing ? (
          <div className="goal-edit">
            <input type="number" min={1} max={999} value={value} aria-label={t('Books this year')} onChange={(event) => setValue(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') save() }} />
            <button className="add-btn" onClick={save}>{t('Save')}</button>
          </div>
        ) : (
          <button className="text-link" onClick={() => { setValue(String(goal.books)); setPages(String(goal.pages ?? 0)); setMinutes(String(goal.minutes ?? 0)); setSeries(String(goal.series ?? 0)); setKinds(goal.kinds ?? READING_KINDS); setEditing(true) }}>
            {t('Change goal')}
          </button>
        )}
      </div>
      <div className="goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={progress.target} aria-valuenow={progress.done} aria-label={t('Reading goal progress')}>
        <i style={{ width: `${progress.pct}%` }} />
      </div>
      <p className="goal-note">
        {progress.met ? `${t('Met')} — ${progress.done} ${t('finished in')} ${goal.year}. ${t('Anything more is a bonus.')}` : `${progress.target - progress.done} ${t('to go in')} ${goal.year}.`}
        {streak > 1 ? ` ${streak}-${t('day finishing streak.')}` : ''}
      </p>
      {(progress.pagesTarget > 0 || progress.minutesTarget > 0 || progress.seriesTarget > 0) && (
        <div className="goal-extra">
          {progress.pagesTarget > 0 && (
            <div>
              <span>{progress.pages} / {progress.pagesTarget} {t('pages')}</span>
              <div className="goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={progress.pagesTarget} aria-valuenow={progress.pages} aria-label={t('Page goal')}><i style={{ width: `${progress.pagesPct}%` }} /></div>
            </div>
          )}
          {progress.minutesTarget > 0 && (
            <div>
              <span>{progress.minutes} / {progress.minutesTarget} {t('minutes')}</span>
              <div className="goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={progress.minutesTarget} aria-valuenow={progress.minutes} aria-label={t('Minutes goal')}><i style={{ width: `${progress.minutesPct}%` }} /></div>
            </div>
          )}
          {progress.seriesTarget > 0 && (
            <div>
              <span>{progress.series} / {progress.seriesTarget} {t('series')}</span>
              <div className="goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={progress.seriesTarget} aria-valuenow={progress.series} aria-label={t('Series goal')}><i style={{ width: `${progress.seriesPct}%` }} /></div>
            </div>
          )}
        </div>
      )}
      {editing && (
        <div className="goal-fields">
          <label>{t('Pages goal')}<input type="number" min={0} value={pages} onChange={(event) => setPages(event.target.value)} /></label>
          <label>{t('Minutes goal')}<input type="number" min={0} value={minutes} onChange={(event) => setMinutes(event.target.value)} /></label>
          <label>{t('Series goal')}<input type="number" min={0} value={series} onChange={(event) => setSeries(event.target.value)} /></label>
          <fieldset>
            <legend>{t('Count as reading')}</legend>
            {READING_KINDS.map((kind) => (
              <label key={kind}><input type="checkbox" checked={kinds.includes(kind)} onChange={() => toggleKind(kind)} /> {t(kind)}</label>
            ))}
          </fieldset>
        </div>
      )}
    </section>
  )
}
