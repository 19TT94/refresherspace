import { createLocalStorageAdapter } from '../localStorageAdapter'
import { runStorageContract } from './storageContract'

import { ATTEMPT_LOG_KEY } from '../../types/attempt'
import { STORAGE_KEY } from '../../types/deck'

runStorageContract('local', createLocalStorageAdapter)

describe('local storage adapter', () => {
  it('loads data saved by the earlier version without a migration', async () => {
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
            cards: [
              {
                id: 'card-1',
                front: 'Capital of France?',
                back: 'Paris',
                frontPlain: 'Capital of France?',
                backPlain: 'Paris',
              },
            ],
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      }),
    )

    expect(await createLocalStorageAdapter().getDeck('deck-1')).toMatchObject({
      title: 'Capitals',
      cards: [{ id: 'card-1', front: 'Capital of France?' }],
    })
  })

  it('stores one attempt when a card is re-marked in the same pass', async () => {
    const storage = createLocalStorageAdapter()
    const base = { deckId: 'd', cardId: 'c', source: 'manual' as const }
    await storage.recordAttempt(
      { ...base, at: '2026-01-02T10:00:00.000Z', verdict: 'fail' },
      '2026-01-02T09:00:00.000Z',
    )
    await storage.recordAttempt(
      { ...base, at: '2026-01-02T10:05:00.000Z', verdict: 'pass' },
      '2026-01-02T09:00:00.000Z',
    )

    expect(
      JSON.parse(localStorage.getItem(ATTEMPT_LOG_KEY) ?? '[]'),
    ).toHaveLength(1)
  })
})
