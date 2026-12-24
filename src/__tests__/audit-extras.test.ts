import { afterEach, describe, expect, it } from 'vitest'
import { finishStreak } from '../lib/streak'
import { LANG_KEY, readLang, saveLang, tr } from '../lib/i18n'
import { statusLog, statusStarted, withStatus } from '../lib/statusLog'
import { normalizeItem } from '../lib/dates'
import type { Item } from '../types'

const item = (patch: Partial<Item> = {}): Item => normalizeItem({
  id: 'x', title: 'A book', kind: 'Book', creator: 'Someone', year: '2001', cover: '', spine: '#000',
  status: 'Want to read', rating: 0, detail: '', genre: 'Fiction', date: 'Jan 1', color: '#000', ...patch,
})

afterEach(() => localStorage.clear())

describe('a change of status is remembered', () => {
  it('records only real changes, newest last, and caps the log', () => {
    const first = withStatus(item(), 'Reading', '2026-01-01T00:00:00Z')
    expect(first.status).toBe('Reading')
    expect(withStatus(first, 'Reading', '2026-01-02T00:00:00Z')).toBe(first)
    expect(statusLog(first)).toEqual([{ status: 'Reading', at: '2026-01-01T00:00:00Z' }])
    let many = first
    for (let i = 2; i <= 35; i += 1) many = withStatus(many, i % 2 ? 'Reading' : 'Completed', `2026-01-${String(i % 28 + 1).padStart(2, '0')}T00:00:00Z`)
    expect(statusLog(many).length).toBe(30)
    expect(statusStarted(many)).toBe(statusLog(many)[0].at)
    expect(statusStarted(item({ addedAt: '2025-01-01' }))).toBe('2025-01-01')
  })
})

describe('a streak of finished days', () => {
  it('counts back through consecutive days, including the one before today', () => {
    const day = (offset: number) => new Date(Date.parse('2026-06-10T12:00:00Z') + offset * 86400000).toISOString().slice(0, 10)
    const now = new Date('2026-06-10T12:00:00Z')
    const passes = (dates: string[]) => dates.map((d, i) => item({ id: `x${i}`, reads: [{ id: `r${i}`, finished: d }] }))
    expect(finishStreak([], now)).toBe(0)
    expect(finishStreak([item()], now)).toBe(0)
    expect(finishStreak(passes([day(-1)]), now)).toBe(1)
    expect(finishStreak(passes([day(0), day(-1), day(-2), day(-4)]), now)).toBe(3)
    expect(finishStreak(passes([day(-2)]), now)).toBe(0)
    expect(finishStreak([item({ finished: day(0) })], now)).toBe(1)
  })
})

describe('interface words in two languages', () => {
  it('reads, saves and only translates what it knows', () => {
    expect(readLang()).toBe('en')
    saveLang('ru')
    expect(readLang()).toBe('ru')
    expect(localStorage.getItem(LANG_KEY)).toBe('ru')
    expect(tr('ru', 'Library')).toBe('Библиотека')
    expect(tr('ru', 'A title the user typed')).toBe('A title the user typed')
    expect(tr('en', 'Library')).toBe('Library')
  })
})
