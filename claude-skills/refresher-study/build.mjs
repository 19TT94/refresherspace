// Usage: node build.mjs deck.json out.html [session.json] [--reload]
import { readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { buildExport } from './lib/session.js'

const here = dirname(fileURLToPath(import.meta.url))

// Keeps the data safe inside a <script> block, and ASCII so chat can publish it.
/** @param {string} json */
const escapeForScript = (json) =>
  json.replace(
    /[<\u0080-\uffff]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
  )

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
  // The page cannot render a missing side, and one bad card would blank it all.
  const cards = exported.deck.cards.map(
    (/** @type {{front?: string | null, back?: string | null}} */ card) => ({
      ...card,
      front: card.front ?? '',
      back: card.back ?? '',
    }),
  )
  const data = {
    ...exported,
    deck: { ...exported.deck, cards },
    edited: Object.keys(session.edits ?? {}),
    current: session.current ?? null,
    rev: Date.now(),
    reload,
  }
  const script = readFileSync(join(here, 'lib', 'page.bundle.js'), 'utf8')
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Refresher study</title>
</head>
<body>
<div id="root"></div>
<script type="application/json" id="deck-data">${escapeForScript(JSON.stringify(data))}</script>
<script>${script.replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>
`
}

// Real paths on both sides: the skill folder is usually installed as a symlink.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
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
