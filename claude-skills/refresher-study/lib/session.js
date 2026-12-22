// Pure session logic. No imports: build.mjs inlines this file into the page.

/**
 * Markdown to plain text, close to what the app's remove-markdown call writes.
 * @param {string} markdown
 * @returns {string}
 */
export const toPlainText = (markdown) =>
  markdown
    .replace(/```[^\n]*\n([\s\S]*?)```/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/gs, '$2')
    .replace(/(\*|_)(.*?)\1/gs, '$2')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

/**
 * Applies edits by card id and attaches the session. Card ids and order are
 * never changed; a card without an id is refused so the app cannot invent one
 * and drop that card's progress on import.
 * @param {any} source a version-1 deck export
 * @param {{
 *   edits?: Record<string, {front?: string, back?: string}>,
 *   grades?: {cardId: string, verdict: 'pass' | 'fail', at: string, answer?: string, feedback?: string}[],
 * }} session
 */
export const buildExport = (source, session = {}) => {
  const { edits = {}, grades = [] } = session
  const cards = source?.deck?.cards
  if (!Array.isArray(cards)) throw new Error('Deck has no cards array.')

  cards.forEach((card, index) => {
    if (typeof card?.id !== 'string' || !card.id) {
      throw new Error(`Card ${index + 1} has no id; progress would be lost on import.`)
    }
  })

  const nextCards = cards.map((card) => {
    const edit = edits[card.id]
    if (!edit) return card
    const front = edit.front ?? card.front
    const back = edit.back ?? card.back
    return {
      id: card.id,
      front,
      back,
      frontPlain: toPlainText(front),
      backPlain: toPlainText(back),
    }
  })

  return {
    ...source,
    deck: { ...source.deck, cards: nextCards },
    session: { grades },
  }
}
