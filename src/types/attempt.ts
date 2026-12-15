export type AttemptVerdict = 'pass' | 'fail'
export type AttemptSource = 'agent' | 'manual'

export interface Attempt {
  deckId: string
  cardId: string
  at: string
  verdict: AttemptVerdict
  source: AttemptSource
}

export const ATTEMPT_LOG_KEY = 'refresherspace-attempts'
