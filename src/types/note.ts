export type NoteStatus = 'open' | 'done'

export interface Note {
  id: string
  deckId: string
  cardId: string
  at: string
  text: string
  status: NoteStatus
}

export const NOTE_LOG_KEY = 'refresherspace-notes'
