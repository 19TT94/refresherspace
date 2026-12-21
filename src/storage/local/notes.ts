import type { Note } from '../../types/note'
import { NOTE_LOG_KEY } from '../../types/note'
import { createId } from '../../lib/cards'

const isNote = (value: unknown): value is Note =>
  typeof value === 'object' &&
  value !== null &&
  'id' in value &&
  'deckId' in value &&
  'cardId' in value &&
  'text' in value &&
  'status' in value

// TODO: replace localStorage with a persistent, synced backend (see #27) so notes
// survive cleared browser data and reach other devices and the mobile app.
export const loadNotes = (): Note[] => {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(NOTE_LOG_KEY) ?? '[]',
    )
    return Array.isArray(parsed) ? parsed.filter(isNote) : []
  } catch {
    return []
  }
}

const saveNotes = (notes: Note[]) =>
  localStorage.setItem(NOTE_LOG_KEY, JSON.stringify(notes))

export const addNote = (deckId: string, cardId: string, text: string): Note => {
  const note: Note = {
    id: createId(),
    deckId,
    cardId,
    at: new Date().toISOString(),
    text,
    status: 'open',
  }
  saveNotes([...loadNotes(), note])
  return note
}

export const markNoteDone = (noteId: string) =>
  saveNotes(
    loadNotes().map((note) =>
      note.id === noteId ? { ...note, status: 'done' } : note,
    ),
  )

/** Open notes for a deck, grouped by card id (oldest first). */
export const openNotesByCard = (deckId: string): Record<string, Note[]> => {
  const grouped: Record<string, Note[]> = {}
  for (const note of loadNotes()) {
    if (note.deckId !== deckId || note.status !== 'open') continue
    ;(grouped[note.cardId] ??= []).push(note)
  }
  return grouped
}
