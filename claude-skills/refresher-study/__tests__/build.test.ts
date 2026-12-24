import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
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
  it('embeds a card containing </script> intact; the page shell loads nothing external', () => {
    const tricky = 'close </script><script>alert(1)</script> \u2028 end'
    const html: string = buildPage(JSON.stringify(deck(tricky)))

    const match = html.match(
      /<script type="application\/json" id="deck-data">([\s\S]*?)<\/script>/,
    )
    expect(match).not.toBeNull()
    expect(JSON.parse(match![1]).deck.cards[0].front).toBe(tricky)
    // The bundled libraries mention URLs in strings; none may be loaded.
    expect(html).not.toMatch(/<(script|link|img|iframe)\b[^>]*\b(src|href)=/i)
  })
})

const dataOf = (html: string) =>
  JSON.parse(html.match(/id="deck-data">([\s\S]*?)<\/script>/)![1])

describe('buildPage card sides and encoding', () => {
  it('gives the page a string for a missing or null card side', () => {
    const broken = deck('Q')
    Object.assign(broken.deck.cards[0], { front: undefined, back: null })

    const [card] = dataOf(buildPage(JSON.stringify(broken))).deck.cards

    expect([card.front, card.back]).toEqual(['', ''])
  })

  it('writes plain ASCII even when a card is not', () => {
    const text = 'arrow \u2192, bad \ufffd, emoji \ud83d\ude00'
    const html: string = buildPage(JSON.stringify(deck(text)))

    expect([...html].every((char) => char.charCodeAt(0) < 128)).toBe(true)
    expect(dataOf(html).deck.cards[0].front).toBe(text)
  })
})

describe('build.mjs command line', () => {
  it('writes the page when run through a symlinked skill folder', () => {
    const dir = mkdtempSync(join(tmpdir(), 'refresher-'))
    try {
      symlinkSync(resolve('claude-skills/refresher-study'), join(dir, 'skill'))
      writeFileSync(join(dir, 'deck.json'), JSON.stringify(deck('Q')))

      execFileSync('node', [join(dir, 'skill', 'build.mjs'), 'deck.json', 'out.html'], {
        cwd: dir,
      })

      expect(existsSync(join(dir, 'out.html'))).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
