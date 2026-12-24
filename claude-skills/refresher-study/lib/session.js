// Pure session logic, shared by build.mjs and export.mjs.

/**
 * Markdown to plain text, close to what the app's remove-markdown call writes.
 * @param {string} markdown
 * @returns {string}
 */
export const toPlainText = (markdown) => {
  /** @type {string[]} */
  const code = []
  // Code is literal: set it aside so the emphasis rules cannot touch it.
  const keep = (/** @type {string} */ _, /** @type {string} */ text) =>
    `\uE000${code.push(text) - 1}\uE000`

  return markdown
    .replace(/```[^\n]*\n([\s\S]*?)```/g, keep)
    .replace(/`([^`]*)`/g, keep)
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    // A marker next to a space is literal (2 * 3), not emphasis.
    .replace(/\*\*(?=\S)(.*?\S)\*\*/gs, '$1')
    .replace(/\*(?=\S)(.*?\S)\*/gs, '$1')
    // Underscores mark emphasis only at word boundaries, never inside a name.
    .replace(/(?<![\p{L}\p{N}_])(__|_)(?=\S)(.*?\S)\1(?![\p{L}\p{N}_])/gsu, '$2')
    .replace(/\uE000(\d+)\uE000/g, (_, index) => code[Number(index)])
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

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
