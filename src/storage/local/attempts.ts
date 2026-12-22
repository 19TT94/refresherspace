import type { Attempt, AttemptVerdict } from '../../types/attempt'
import { ATTEMPT_LOG_KEY } from '../../types/attempt'

const isAttempt = (value: unknown): value is Attempt =>
  typeof value === 'object' &&
  value !== null &&
  'deckId' in value &&
  'cardId' in value &&
  'at' in value &&
  'verdict' in value &&
  'source' in value

export const loadAttempts = (): Attempt[] => {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(ATTEMPT_LOG_KEY) ?? '[]',
    )
    return Array.isArray(parsed) ? parsed.filter(isAttempt) : []
  } catch {
    return []
  }
}

/** Each card's most recent saved verdict for a deck, keyed by card id. */
export const latestVerdicts = (
  deckId: string,
  cardIds: string[],
): Record<string, AttemptVerdict> => {
  const known = new Set(cardIds)
  const latest: Record<string, Attempt> = {}
  for (const entry of loadAttempts()) {
    if (entry.deckId !== deckId || !known.has(entry.cardId)) continue
    const current = latest[entry.cardId]
    if (!current || entry.at >= current.at) latest[entry.cardId] = entry
  }
  return Object.fromEntries(
    Object.entries(latest).map(([cardId, entry]) => [cardId, entry.verdict]),
  )
}

/**
 * Appends an attempt. An earlier entry for the same card made since
 * `passStartedAt` (the current practice pass) is replaced, not duplicated.
 */
export const recordAttempt = (attempt: Attempt, passStartedAt: string) => {
  const kept = loadAttempts().filter(
    (entry) =>
      !(
        entry.deckId === attempt.deckId &&
        entry.cardId === attempt.cardId &&
        entry.at >= passStartedAt
      ),
  )
  localStorage.setItem(ATTEMPT_LOG_KEY, JSON.stringify([...kept, attempt]))
}

/** Adds every entry to the log; nothing is replaced. */
export const appendAttempts = (attempts: Attempt[]) => {
  localStorage.setItem(
    ATTEMPT_LOG_KEY,
    JSON.stringify([...loadAttempts(), ...attempts]),
  )
}

export const listAttempts = (deckId: string): Attempt[] =>
  loadAttempts().filter((entry) => entry.deckId === deckId)
