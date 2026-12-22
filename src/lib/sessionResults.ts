import type { AppStorage } from '../storage/types'
import type { Attempt, AttemptVerdict } from '../types/attempt'

interface Grade {
  cardId: string
  verdict: AttemptVerdict
  at: string
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isGrade = (value: unknown): value is Grade =>
  isRecord(value) &&
  typeof value.cardId === 'string' &&
  (value.verdict === 'pass' || value.verdict === 'fail') &&
  typeof value.at === 'string' &&
  !Number.isNaN(Date.parse(value.at))

/** The file's grades, or null unless every one of them is usable. */
export const parseGrades = (raw: string): Grade[] | null => {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRecord(parsed) || !isRecord(parsed.session)) return null
  const { grades } = parsed.session
  return Array.isArray(grades) && grades.every(isGrade) ? grades : null
}

export type LoadSessionResult =
  | {
      ok: true
      added: number
      /** Grades for cards that are not in the deck. */
      skipped: number
    }
  | { ok: false; error: string }

/** Adds the grades in a study export to a deck's attempt log. */
export const loadSessionResults = async (
  file: Blob,
  deckId: string,
  storage: AppStorage,
): Promise<LoadSessionResult> => {
  const grades = parseGrades(await file.text())
  if (!grades) {
    return { ok: false, error: 'File has no valid study session results.' }
  }

  const deck = await storage.getDeck(deckId)
  if (!deck) throw new Error('Current deck was not found.')
  const cardIds = new Set(deck.cards.map((card) => card.id))
  const known = grades.filter(({ cardId }) => cardIds.has(cardId))

  // Compared as instants: a backend may write a saved time back differently.
  const key = (cardId: string, at: string) => `${cardId} ${Date.parse(at)}`
  const saved = new Set(
    (await storage.listAttempts(deckId)).map((entry) =>
      key(entry.cardId, entry.at),
    ),
  )

  // Times are rewritten in the app's own format, which sorts as text.
  const added: Attempt[] = known
    .filter(({ cardId, at }) => {
      const entry = key(cardId, at)
      if (saved.has(entry)) return false
      saved.add(entry)
      return true
    })
    .map(({ cardId, verdict, at }) => ({
      deckId,
      cardId,
      verdict,
      at: new Date(at).toISOString(),
      source: 'agent',
    }))
  await storage.appendAttempts(added)

  return {
    ok: true,
    added: added.length,
    skipped: grades.length - known.length,
  }
}
