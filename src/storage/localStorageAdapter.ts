import {
  appendAttempts,
  latestVerdicts,
  listAttempts,
  recordAttempt,
} from './local/attempts'
import { addNote, markNoteDone, openNotesByCard } from './local/notes'
import {
  createDeck,
  getDeck,
  loadStore,
  replaceDeckFromExport,
  updateDeck,
} from './local/store'
import type { AppStorage } from './types'

// The browser-storage adapter. Each method does its work as soon as it is
// called, so calls made in order are applied in order.
export const createLocalStorageAdapter = (): AppStorage => ({
  listDecks: async () => loadStore().decks,
  listCollections: async () => loadStore().collections,
  getDeck: async (deckId) => getDeck(loadStore(), deckId),
  createDeck: async (title, collectionName) =>
    createDeck(loadStore(), title, collectionName).deck,
  saveDeck: async (deck) => {
    updateDeck(loadStore(), deck.id, () => deck)
  },
  replaceDeckFromExport: async (deckId, deckExport) => {
    const result = replaceDeckFromExport(loadStore(), deckId, deckExport)
    if ('error' in result) throw new Error(result.error)
    return result.deck
  },
  recordAttempt: async (attempt, passStartedAt) =>
    recordAttempt(attempt, passStartedAt),
  appendAttempts: async (attempts) => appendAttempts(attempts),
  listAttempts: async (deckId) => listAttempts(deckId),
  latestVerdicts: async (deckId, cardIds) => latestVerdicts(deckId, cardIds),
  addNote: async (deckId, cardId, text) => addNote(deckId, cardId, text),
  markNoteDone: async (noteId) => markNoteDone(noteId),
  openNotesByCard: async (deckId) => openNotesByCard(deckId),
})
