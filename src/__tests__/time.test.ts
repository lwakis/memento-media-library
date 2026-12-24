import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ROOM, accentColors, hourFor, lightAtHour, moodForHour, normalizeRoom, seasonFor, seasonForDate, skyAtHour,
} from '../room/config'
import type { Item } from '../types'

const item = (color: string): Item => ({
  id: color, title: color, kind: 'Book', creator: '', year: '2026', cover: '', spine: color,
  status: '', rating: 0, detail: '', genre: '', date: 'Jan 01', color,
})

describe('the hour and the season', () => {
  it('reads the season from the month', () => {
    expect(seasonForDate(new Date(2026, 0, 1))).toBe('winter')
    expect(seasonForDate(new Date(2026, 3, 1))).toBe('spring')
    expect(seasonForDate(new Date(2026, 6, 1))).toBe('summer')
    expect(seasonForDate(new Date(2026, 10, 1))).toBe('autumn')
    expect(seasonFor('winter', new Date(2026, 6, 1))).toBe('winter')
    expect(seasonFor('date', new Date(2026, 6, 1))).toBe('summer')
  })

  it('follows the wall clock unless an hour was chosen', () => {
    const now = new Date(2026, 0, 1, 18, 30)
    expect(hourFor(null, now)).toBe(18.5)
    expect(hourFor(7.25, now)).toBe(7.25)
    expect(hourFor(27, now)).toBe(3)
    expect(hourFor(-1, now)).toBe(23)
    expect(hourFor(Number.NaN, now)).toBe(18.5)
  })

  it('interpolates light without jumps', () => {
    expect(lightAtHour(2).label).toBe('Late evening')
    expect(lightAtHour(12).label).toBe('Daylight')
    expect(lightAtHour(19).label).toBe('Candlelight')
    expect(lightAtHour(12).keyI).toBeGreaterThan(lightAtHour(6).keyI)
    expect(lightAtHour(6).keyI).toBeGreaterThan(lightAtHour(2).keyI)
    expect(lightAtHour(Number.NaN).keyI).toBeCloseTo(lightAtHour(12).keyI)
    expect(lightAtHour(30).label).toBe('Daylight')
  })

  it('crossfades the sky through dawn and dusk', () => {
    expect(skyAtHour(2)).toEqual(['night', 'night', 0])
    expect(skyAtHour(12)).toEqual(['day', 'day', 0])
    expect(skyAtHour(6)).toEqual(['night', 'day', 0.5])
    expect(skyAtHour(16.5)).toEqual(['day', 'dusk', 0.5])
    expect(skyAtHour(20.75)).toEqual(['dusk', 'night', 0.5])
    expect(skyAtHour(Number.NaN)).toEqual(['day', 'day', 0])
  })

  it('borrows spine colours from the newest pieces', () => {
    expect(accentColors([item('#aabbcc'), item('nope'), item('#123456'), item('#ffffff'), item('#000000')]))
      .toEqual(['#aabbcc', '#123456', '#ffffff'])
    expect(accentColors([], 2)).toEqual([])
  })

  it('keeps the hour and season across a save', () => {
    expect(normalizeRoom({ hour: 21, season: 'autumn' })).toMatchObject({ hour: 21, season: 'autumn' })
    expect(normalizeRoom({ hour: 25, season: 'springtide' })).toMatchObject({ hour: DEFAULT_ROOM.hour, season: 'date' })
    expect(normalizeRoom({ hour: '7', cat: 0, calm: 'yes' })).toMatchObject({ hour: null, cat: true, calm: false })
    expect(moodForHour(12)).toBe('daylight')
  })
})
