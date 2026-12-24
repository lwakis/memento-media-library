/** A challenge is a small file you can hand to a friend — no server, no account. */
import type { Item } from '../types'
import { KEYS } from './keys'
import { clearList, readList, saveList } from './listStore'

export const CHALLENGES_KEY = KEYS.challenges
export type Challenge = { id: string; title: string; tag: string; target: number; year: number }

const isChallenge = (entry: unknown): entry is Challenge => !!entry && typeof entry === 'object' && !Array.isArray(entry)
  && typeof (entry as Challenge).id === 'string' && typeof (entry as Challenge).title === 'string'
  && typeof (entry as Challenge).tag === 'string'
  && typeof (entry as Challenge).target === 'number' && Number.isFinite((entry as Challenge).target)
  && typeof (entry as Challenge).year === 'number' && Number.isFinite((entry as Challenge).year)

export function readChallenges(): Challenge[] {
  return readList(CHALLENGES_KEY, isChallenge)
}

export function saveChallenges(list: Challenge[]): boolean {
  return saveList(CHALLENGES_KEY, list)
}

export function makeChallenge(title: string, tag: string, target: number, year = new Date().getFullYear()): Challenge {
  return {
    id: `challenge-${Date.now()}-${Math.round(Math.random() * 1000)}`,
    title: title.trim().slice(0, 60) || 'Reading challenge',
    tag: tag.trim().toLowerCase().replace(/^#/, '').slice(0, 24),
    target: Math.max(1, Math.min(365, Math.round(target))),
    year,
  }
}

export function challengeDone(challenge: Challenge, items: Item[]): number {
  const prefix = `${challenge.year}-`
  return items.filter((item) => {
    if (challenge.tag && !(item.tags ?? []).includes(challenge.tag)) return false
    if (item.status !== 'Completed') return false
    const finished = item.finished ?? item.reads?.find((read) => read.finished)?.finished ?? ''
    return !finished || finished.startsWith(prefix)
  }).length
}

export function parseChallenge(raw: unknown): Challenge | null {
  if (!raw || typeof raw !== 'object') return null
  const bag = raw as Record<string, unknown>
  if (bag.app !== 'memento-challenge' || typeof bag.title !== 'string') return null
  const target = Number(bag.target)
  if (!Number.isFinite(target) || target < 1) return null
  return makeChallenge(bag.title, String(bag.tag ?? ''), target, Number(bag.year) || new Date().getFullYear())
}

export function challengeFile(challenge: Challenge): string {
  return JSON.stringify({ app: 'memento-challenge', version: 1, ...challenge }, null, 2)
}

export function clearChallenges(): void {
  clearList(CHALLENGES_KEY)
}
