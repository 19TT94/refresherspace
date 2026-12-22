import { createLocalStorageAdapter } from '../../storage/localStorageAdapter'
import { createSupabaseAdapter } from '../../storage/supabase/supabaseAdapter'
import { createFakeSupabase } from '../../storage/__tests__/fakeSupabase'
import type { AppStorage } from '../../storage/types'

// Utils
import { loadSessionResults } from '../sessionResults'

const card = (id: string) => ({
  id,
  front: id,
  back: id,
  frontPlain: id,
  backPlain: id,
})

const grade = (cardId: string, verdict: 'pass' | 'fail', at: string) => ({
  cardId,
  verdict,
  at,
  answer: 'an answer',
  feedback: 'some feedback',
})

const sessionFile = (grades: unknown[]) =>
  new File([JSON.stringify({ version: 1, session: { grades } })], 'study.json')

const makeDeck = async (storage: AppStorage) => {
  const deck = await storage.createDeck('Capitals', '')
  await storage.saveDeck({ ...deck, cards: [card('card-1'), card('card-2')] })
  return deck.id
}

/** Saved attempts in a fixed order, with times as instants. */
const saved = async (storage: AppStorage, deckId: string) =>
  (await storage.listAttempts(deckId))
    .map(({ cardId, verdict, source, at }) => ({
      cardId,
      verdict,
      source,
      at: Date.parse(at),
    }))
    .sort((a, b) => a.at - b.at)

const adapters: [string, () => AppStorage][] = [
  ['local', createLocalStorageAdapter],
  [
    'supabase',
    () => {
      const fake = createFakeSupabase()
      return createSupabaseAdapter(fake.client, fake.userId)
    },
  ],
]

describe.each(adapters)('%s: loadSessionResults', (_label, makeStorage) => {
  it('saves every grade for a known card as an agent attempt, retries included', async () => {
    const storage = makeStorage()
    const deckId = await makeDeck(storage)

    await loadSessionResults(
      sessionFile([
        grade('card-1', 'fail', '2026-01-02T10:00:00Z'),
        grade('card-2', 'pass', '2026-01-02T10:01:00Z'),
        grade('card-1', 'pass', '2026-01-02T10:02:00Z'),
      ]),
      deckId,
      storage,
    )

    const agent = (cardId: string, verdict: string, time: string) => ({
      cardId,
      verdict,
      source: 'agent',
      at: Date.parse(time),
    })
    expect(await saved(storage, deckId)).toEqual([
      agent('card-1', 'fail', '2026-01-02T10:00:00Z'),
      agent('card-2', 'pass', '2026-01-02T10:01:00Z'),
      agent('card-1', 'pass', '2026-01-02T10:02:00Z'),
    ])
  })

  it('adds nothing when the same file is loaded twice', async () => {
    const storage = makeStorage()
    const deckId = await makeDeck(storage)
    const file = sessionFile([
      grade('card-1', 'fail', '2026-01-02T10:00:00Z'),
      grade('card-1', 'pass', '2026-01-02T10:02:00Z'),
    ])

    await loadSessionResults(file, deckId, storage)
    await loadSessionResults(file, deckId, storage)

    expect(await saved(storage, deckId)).toHaveLength(2)
  })

  it('skips and counts grades for cards that are not in the deck', async () => {
    const storage = makeStorage()
    const deckId = await makeDeck(storage)

    const result = await loadSessionResults(
      sessionFile([
        grade('card-1', 'pass', '2026-01-02T10:00:00Z'),
        grade('removed', 'fail', '2026-01-02T10:01:00Z'),
        grade('removed', 'pass', '2026-01-02T10:02:00Z'),
      ]),
      deckId,
      storage,
    )

    expect(result).toMatchObject({ added: 1, skipped: 2 })
    expect((await saved(storage, deckId)).map((entry) => entry.cardId)).toEqual(
      ['card-1'],
    )
  })

  it('rejects a file with no valid session block and writes nothing', async () => {
    const storage = makeStorage()
    const deckId = await makeDeck(storage)
    const good = grade('card-1', 'pass', '2026-01-02T10:00:00Z')
    const contents = [
      'not json',
      JSON.stringify({ version: 1, deck: {} }),
      JSON.stringify({ session: { grades: 'none' } }),
      JSON.stringify({ session: { grades: [good, { cardId: 'card-2' }] } }),
      JSON.stringify({ session: { grades: [good, { ...good, at: 'today' }] } }),
    ]

    for (const content of contents) {
      const file = new File([content], 'study.json')
      expect(
        await loadSessionResults(file, deckId, storage),
        content,
      ).toMatchObject({ ok: false, error: expect.any(String) })
    }
    expect(await saved(storage, deckId)).toEqual([])
  })

  it('keeps the attempts already made in the app', async () => {
    const storage = makeStorage()
    const deckId = await makeDeck(storage)
    await storage.recordAttempt(
      {
        deckId,
        cardId: 'card-1',
        verdict: 'fail',
        at: '2026-01-02T09:00:00.000Z',
        source: 'manual',
      },
      '2026-01-02T08:00:00.000Z',
    )

    await loadSessionResults(
      sessionFile([grade('card-1', 'pass', '2026-01-02T10:00:00Z')]),
      deckId,
      storage,
    )

    expect(await saved(storage, deckId)).toMatchObject([
      { source: 'manual', verdict: 'fail' },
      { source: 'agent', verdict: 'pass' },
    ])
  })

  it('saves a grade listed twice in one file once', async () => {
    const storage = makeStorage()
    const deckId = await makeDeck(storage)
    const once = grade('card-1', 'pass', '2026-01-02T10:00:00Z')

    await loadSessionResults(sessionFile([once, once]), deckId, storage)

    expect(await saved(storage, deckId)).toHaveLength(1)
  })
})
