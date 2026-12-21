import type { AppStorage } from '../types'
import type { DeckExport } from '../../types/deck'

const card = (id: string, front: string) => ({
  id,
  front,
  back: 'Paris',
  frontPlain: front,
  backPlain: 'Paris',
})

const attempt = (
  deckId: string,
  cardId: string,
  verdict: 'pass' | 'fail',
  at: string,
) => ({ deckId, cardId, at, verdict, source: 'manual' as const })

// The behaviour every AppStorage implementation must have. Run it once per
// adapter so they cannot drift apart.
export const runStorageContract = (
  label: string,
  makeStorage: () => AppStorage,
) => {
  describe(`${label}: storage contract`, () => {
    it('creates a deck in a named collection and lists it with its collections', async () => {
      const storage = makeStorage()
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
      const storage = makeStorage()
      const created = await storage.createDeck('Capitals', '')

      await storage.saveDeck({
        ...created,
        cards: [card('card-1', 'Capital of Spain?')],
      })

      expect((await storage.getDeck(created.id))?.cards[0].front).toBe(
        'Capital of Spain?',
      )
      expect(await storage.getDeck('missing')).toBeUndefined()
    })

    it('replaces a deck from an export and rejects an unknown deck', async () => {
      const storage = makeStorage()
      const created = await storage.createDeck('Capitals', '')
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

      await storage.replaceDeckFromExport(created.id, deckExport)
      expect(await storage.getDeck(created.id)).toMatchObject({
        id: created.id,
        title: 'Imported',
      })
      await expect(
        storage.replaceDeckFromExport('nope', deckExport),
      ).rejects.toThrow('Current deck was not found.')
    })

    it('keeps the latest verdict per card for one deck and replaces a re-mark in the same pass', async () => {
      const storage = makeStorage()
      const { id } = await storage.createDeck('Capitals', '')
      const pass = '2026-01-02T09:00:00.000Z'
      await storage.recordAttempt(
        attempt(id, 'card-1', 'fail', '2026-01-02T10:00:00.000Z'),
        pass,
      )
      await storage.recordAttempt(
        attempt(id, 'card-1', 'pass', '2026-01-02T10:05:00.000Z'),
        pass,
      )

      expect(await storage.latestVerdicts(id, ['card-1'])).toEqual({
        'card-1': 'pass',
      })
      expect(await storage.latestVerdicts('other-deck', ['card-1'])).toEqual({})
    })

    it('lists a new note as open and drops it once it is marked done', async () => {
      const storage = makeStorage()
      const { id } = await storage.createDeck('Capitals', '')
      const note = await storage.addNote(id, 'card-1', 'Add an example')

      expect(await storage.openNotesByCard(id)).toMatchObject({
        'card-1': [{ id: note.id, text: 'Add an example', status: 'open' }],
      })

      await storage.markNoteDone(note.id)
      expect(await storage.openNotesByCard(id)).toEqual({})
    })
  })
}
