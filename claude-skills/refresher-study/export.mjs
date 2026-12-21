// Usage: node export.mjs deck.json session.json out.json
// Writes the deck export with edits applied plus a `session` block of grades
// with each answer and verdict. session.json: { edits, grades }.
import { readFileSync, writeFileSync } from 'node:fs'

import { buildExport } from './lib/session.js'

const [deckPath, sessionPath, output] = process.argv.slice(2)
if (!deckPath || !sessionPath || !output) {
  console.error('Usage: node export.mjs deck.json session.json out.json')
  process.exit(1)
}
try {
  const exported = buildExport(
    JSON.parse(readFileSync(deckPath, 'utf8')),
    JSON.parse(readFileSync(sessionPath, 'utf8')),
  )
  writeFileSync(output, `${JSON.stringify(exported, null, 2)}\n`)
  console.log(`Wrote ${output}`)
} catch (error) {
  console.error(`Could not export: ${error instanceof Error ? error.message : error}`)
  process.exit(1)
}
