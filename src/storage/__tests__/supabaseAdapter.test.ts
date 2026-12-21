import { createSupabaseAdapter } from '../supabase/supabaseAdapter'
import { createFakeSupabase } from './fakeSupabase'
import { runStorageContract } from './storageContract'

runStorageContract('supabase', () => {
  const fake = createFakeSupabase()
  return createSupabaseAdapter(fake.client, fake.userId)
})

describe('supabase adapter', () => {
  it('rejects with the database message instead of returning empty data', async () => {
    const fake = createFakeSupabase()
    const storage = createSupabaseAdapter(fake.client, fake.userId)

    fake.failNext('permission denied for table decks')
    await expect(storage.listDecks()).rejects.toThrow(
      'permission denied for table decks',
    )
  })

  it('stores one attempt when a card is re-marked in the same pass', async () => {
    const fake = createFakeSupabase()
    const storage = createSupabaseAdapter(fake.client, fake.userId)
    const { id } = await storage.createDeck('Capitals', '')
    const base = { deckId: id, cardId: 'c', source: 'manual' as const }

    await storage.recordAttempt(
      { ...base, at: '2026-01-02T10:00:00.000Z', verdict: 'fail' },
      '2026-01-02T09:00:00.000Z',
    )
    await storage.recordAttempt(
      { ...base, at: '2026-01-02T10:05:00.000Z', verdict: 'pass' },
      '2026-01-02T09:00:00.000Z',
    )

    expect(fake.tables.attempts).toHaveLength(1)
  })
})
