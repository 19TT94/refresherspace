// Rebuilds ../lib/markdown.bundle.mjs from the repo's node_modules (run from the
// repo root: node claude-skills/refresher-study/tools/bundle-markdown.mjs).
// The skill folder ships the bundle so it needs no node_modules when installed.
import { rolldown } from 'rolldown'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const bundle = await rolldown({
  input: join(here, 'markdown-entry.mjs'),
  platform: 'node',
})
await bundle.write({
  file: join(here, '..', 'lib', 'markdown.bundle.mjs'),
  format: 'esm',
  minify: true,
})
console.log('Wrote lib/markdown.bundle.mjs')
