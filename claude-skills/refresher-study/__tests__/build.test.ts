import { describe, expect, it } from 'vitest'

// @ts-expect-error plain JS build script
import { buildPage } from '../build.mjs'

const deck = (front: string) => ({
  version: 1,
  deck: {
    id: 'd',
    title: 'T',
    description: '',
    collectionId: '',
    collectionName: '',
    updatedAt: '2026-01-01T00:00:00.000Z',
    cards: [{ id: 'a', front, back: 'B', frontPlain: front, backPlain: 'B' }],
  },
})

describe('buildPage', () => {
  it('embeds a card containing </script> intact and makes no network references', () => {
    const tricky = 'close </script><script>alert(1)</script> \u2028 end'
    const html: string = buildPage(JSON.stringify(deck(tricky)))

    const match = html.match(
      /<script type="application\/json" id="deck-data">([\s\S]*?)<\/script>/,
    )
    expect(match).not.toBeNull()
    expect(JSON.parse(match![1]).deck.cards[0].front).toBe(tricky)
    expect(html).not.toMatch(/https?:\/\//i)
  })
})
