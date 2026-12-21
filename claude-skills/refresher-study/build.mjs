// Usage: node build.mjs deck.json out.html [session.json] [--reload]
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { renderMarkdown } from './lib/markdown.bundle.mjs'
import { buildExport } from './lib/session.js'

const here = dirname(fileURLToPath(import.meta.url))

// Keeps JSON safe inside a <script> block (and valid in older JS engines).
/** @param {string} json */
const escapeForScript = (json) =>
  json
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')

/**
 * Builds the single-file page from a version-1 deck export JSON string.
 * The optional session ({ edits, grades, current }) is applied to the displayed
 * cards and shown as badges; the page itself never records anything.
 * @param {string} rawDeck
 * @param {Parameters<typeof buildExport>[1] & { current?: number }} [session]
 * @param {{ reload?: boolean }} [options] reload: the page reloads itself every
 *   few seconds (local file in Claude Code); leave off inside an artifact
 */
export const buildPage = (rawDeck, session = {}, { reload = false } = {}) => {
  const exported = buildExport(JSON.parse(rawDeck), session) // refuses missing ids
  const html = Object.fromEntries(
    exported.deck.cards.map((/** @type {{id: string, front: string, back: string}} */ card) => [
      card.id,
      { front: renderMarkdown(card.front), back: renderMarkdown(card.back) },
    ]),
  )
  return renderTemplate({
    ...exported,
    html,
    edited: Object.keys(session.edits ?? {}),
    current: session.current ?? null,
    rev: Date.now(),
    reload,
  })
}

/** @param {unknown} deck */
const renderTemplate = (deck) => {
  const template = readFileSync(join(here, 'template.html'), 'utf8')
  const inline = (/** @type {string} */ file) =>
    readFileSync(join(here, 'lib', file), 'utf8').replace(/^export /gm, '')
  const sessionJs = inline('session.js')
  return template
    .replace('/*__SESSION_JS__*/', () => sessionJs)
    .replace('__DECK_JSON__', () => escapeForScript(JSON.stringify(deck)))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const reload = args.includes('--reload')
  const [input, output, sessionPath] = args.filter((arg) => arg !== '--reload')
  if (!input || !output) {
    console.error('Usage: node build.mjs deck.json out.html [session.json] [--reload]')
    process.exit(1)
  }
  try {
    const session = sessionPath ? JSON.parse(readFileSync(sessionPath, 'utf8')) : {}
    writeFileSync(output, buildPage(readFileSync(input, 'utf8'), session, { reload }))
    console.log(`Wrote ${output}`)
  } catch (error) {
    console.error(`Could not build: ${error instanceof Error ? error.message : error}`)
    process.exit(1)
  }
}
