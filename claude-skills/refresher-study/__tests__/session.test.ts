import { describe, expect, it } from 'vitest'

import { parseDeckExport } from '../../../src/lib/deckJson'
// @ts-expect-error plain JS module shared with the built page
import { buildExport } from '../lib/session.js'

const source = {
  version: 1,
  deck: {
    id: 'deck-1',
    title: 'CCA-F',
    description: '',
    collectionId: 'c1',
    collectionName: 'Exams',
    updatedAt: '2026-01-01T00:00:00.000Z',
    cards: [
      { id: 'a', front: 'Q1', back: 'A1', frontPlain: 'Q1', backPlain: 'A1' },
      { id: 'b', front: 'Q2', back: 'A2', frontPlain: 'Q2', backPlain: 'A2' },
      { id: 'c', front: 'Q3', back: 'A3', frontPlain: 'Q3', backPlain: 'A3' },
    ],
  },
}

describe('buildExport', () => {
  it('applies edits, regenerates plain text, keeps ids and order', () => {
    const out = buildExport(source, {
      edits: { b: { front: 'What is **Agent**?', back: '- spawns\n- subagents' } },
    })

    expect(out.deck.cards.map((card: { id: string }) => card.id)).toEqual([
      'a',
      'b',
      'c',
    ])
    expect(out.deck.cards[1]).toEqual({
      id: 'b',
      front: 'What is **Agent**?',
      back: '- spawns\n- subagents',
      frontPlain: 'What is Agent?',
      backPlain: 'spawns\nsubagents',
    })
    expect(out.deck.cards[0]).toEqual(source.deck.cards[0])
    expect(out.deck.id).toBe('deck-1')
  })

  it("keeps file-pattern asterisks in an edited card's plain text", () => {
    const out = buildExport(source, {
      edits: { a: { back: '`**/*.js` matches every **script**' } },
    })

    expect(out.deck.cards[0].backPlain).toBe('**/*.js matches every script')
  })

  it("keeps underscores inside names in an edited card's plain text", () => {
    const out = buildExport(source, {
      edits: { a: { back: 'snake_case_name and stop_reason are _fields_' } },
    })

    expect(out.deck.cards[0].backPlain).toBe('snake_case_name and stop_reason are fields')
  })

  it("keeps asterisks used as multiplication in an edited card's plain text", () => {
    const out = buildExport(source, {
      edits: { a: { back: '2 * 3 * 4 is *not* 9' } },
    })

    expect(out.deck.cards[0].backPlain).toBe('2 * 3 * 4 is not 9')
  })

  it('exports grades with the answer and feedback; the deck part imports in the app', () => {
    const out = buildExport(source, {
      grades: [
        { cardId: 'a', verdict: 'pass', at: '2026-02-01T10:00:00.000Z', answer: 'A1', feedback: 'Matches.' },
        { cardId: 'c', verdict: 'fail', at: '2026-02-01T10:01:00.000Z', answer: 'x', feedback: 'Misses it.' },
      ],
    })

    expect(out.session.grades).toEqual([
      { cardId: 'a', verdict: 'pass', at: '2026-02-01T10:00:00.000Z', answer: 'A1', feedback: 'Matches.' },
      { cardId: 'c', verdict: 'fail', at: '2026-02-01T10:01:00.000Z', answer: 'x', feedback: 'Misses it.' },
    ])

    const parsed = parseDeckExport(JSON.stringify(out))
    expect(parsed.ok).toBe(true)
    if (parsed.ok) {
      expect(parsed.data.deck.cards.map((card) => card.id)).toEqual(['a', 'b', 'c'])
    }
  })

  it('refuses a deck with a card missing its id', () => {
    const broken = {
      ...source,
      deck: { ...source.deck, cards: [...source.deck.cards, { front: 'Q', back: 'A' }] },
    }
    expect(() => buildExport(broken, {})).toThrow(/card 4.*id/i)
  })
})
