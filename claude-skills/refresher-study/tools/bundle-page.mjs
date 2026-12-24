// Compiles page.tsx and the app components it imports into one browser script.
// Run from the repo root: node claude-skills/refresher-study/tools/bundle-page.mjs
import { rolldown } from 'rolldown'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const bundle = await rolldown({
  input: join(here, '..', 'page', 'page.tsx'),
  platform: 'browser',
  transform: { define: { 'process.env.NODE_ENV': '"production"' } },
})
const file = join(here, '..', 'lib', 'page.bundle.js')
await bundle.write({
  file,
  format: 'iife',
  minify: true,
})
// Chat's artifact publisher rejects some literal characters (U+FFFD in a library),
// so write everything outside ASCII as an escape.
const ascii = readFileSync(file, 'utf8').replace(
  /[\u0080-\uffff]/g,
  (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
)
writeFileSync(file, ascii)
console.log('Wrote lib/page.bundle.js')
