import type { Flashcard } from '../types/deck'
import { withPlainFields } from './markdown'

export const createId = (): string => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }

  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export const createEmptyCard = (): Flashcard =>
  withPlainFields({
    id: createId(),
    front: '',
    back: '',
  })
