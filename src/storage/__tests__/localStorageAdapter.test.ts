import { createLocalStorageAdapter } from '../localStorageAdapter'

import { ATTEMPT_LOG_KEY } from '../../types/attempt'
import { STORAGE_KEY, type DeckExport } from '../../types/deck'

const card = (id: string, front: string) => ({
  id,
  front,
  back: 'Paris',
  frontPlain: front,
  backPlain: 'Paris',
})

const seedStore = () =>
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 1,
      collections: [{ id: 'col-1', name: 'Default' }],
      decks: [
        {
          id: 'deck-1',
          title: 'Capitals',
          description: '',
          collectionId: 'col-1',
          cards: [card('card-1', 'Capital of France?')],
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    }),
  )

const attempt = (cardId: string, verdict: 'pass' | 'fail', at: string) => ({
  deckId: 'deck-1',
  cardId,
  at,
  verdict,
  source: 'manual' as const,
})

describe('local storage adapter', () => {
  it('creates a deck in a named collection and lists it with its collections', async () => {
    const storage = createLocalStorageAdapter()
    const deck = await storage.createDeck('Spanish verbs', 'Languages')

    const [decks, collections] = await Promise.all([
      storage.listDecks(),
      storage.listCollections(),
    ])
    const collection = collections.find((item) => item.name === 'Languages')
    expect(decks).toMatchObject([{ id: deck.id, title: 'Spanish verbs' }])
    expect(deck.collectionId).toBe(collection?.id)
  })

  it('returns a saved deck change on the next read', async () => {
    seedStore()
    const storage = createLocalStorageAdapter()
    const deck = await storage.getDeck('deck-1')

    await storage.saveDeck({
      ...deck!,
      cards: [card('card-1', 'Capital of Spain?')],
    })

    expect((await storage.getDeck('deck-1'))?.cards[0].front).toBe(
      'Capital of Spain?',
    )
  })

  it('loads data saved by the earlier version without a migration', async () => {
    seedStore()
    const storage = createLocalStorageAdapter()

    expect(await storage.getDeck('deck-1')).toMatchObject({
      title: 'Capitals',
      cards: [{ id: 'card-1', front: 'Capital of France?' }],
    })
    expect(await storage.getDeck('missing')).toBeUndefined()
  })

  it('replaces a deck from an export and rejects an unknown deck', async () => {
    seedStore()
    const storage = createLocalStorageAdapter()
    const deckExport: DeckExport = {
      version: 1,
      deck: {
        id: 'other',
        title: 'Imported',
        description: '',
        collectionId: '',
        collectionName: 'Default',
        cards: [card('card-9', 'Imported front')],
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    }

    await storage.replaceDeckFromExport('deck-1', deckExport)
    expect(await storage.getDeck('deck-1')).toMatchObject({
      id: 'deck-1',
      title: 'Imported',
    })
    await expect(
      storage.replaceDeckFromExport('nope', deckExport),
    ).rejects.toThrow('Current deck was not found.')
  })

  it('keeps the latest verdict per card for one deck and replaces a re-mark in the same pass', async () => {
    const storage = createLocalStorageAdapter()
    await storage.recordAttempt(
      attempt('card-1', 'fail', '2026-01-02T10:00:00.000Z'),
      '2026-01-02T09:00:00.000Z',
    )
    await storage.recordAttempt(
      attempt('card-1', 'pass', '2026-01-02T10:05:00.000Z'),
      '2026-01-02T09:00:00.000Z',
    )

    expect(await storage.latestVerdicts('deck-1', ['card-1'])).toEqual({
      'card-1': 'pass',
    })
    expect(await storage.latestVerdicts('deck-2', ['card-1'])).toEqual({})
    expect(
      JSON.parse(localStorage.getItem(ATTEMPT_LOG_KEY) ?? '[]'),
    ).toHaveLength(1)
  })

  it('lists a new note as open and drops it once it is marked done', async () => {
    const storage = createLocalStorageAdapter()
    const note = await storage.addNote('deck-1', 'card-1', 'Add an example')

    expect(await storage.openNotesByCard('deck-1')).toMatchObject({
      'card-1': [{ id: note.id, text: 'Add an example', status: 'open' }],
    })

    await storage.markNoteDone(note.id)
    expect(await storage.openNotesByCard('deck-1')).toEqual({})
  })
})
