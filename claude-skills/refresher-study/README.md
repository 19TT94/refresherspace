# refresher-study

Claude skill for studying a Refresher Space deck offline. Install by copying or
symlinking this folder to `~/.claude/skills/refresher-study/`:

```bash
ln -s "$(pwd)" ~/.claude/skills/refresher-study
```

Then in Claude: attach a deck export and say "study this deck". Tests live in
`__tests__/` and run with `npm test` from the repo root.

## Changing the page

The page is React, in `page/page.tsx`, and uses the app's card, Markdown, button
and theme. After changing it or those components, rebuild the committed bundle
from the repo root:

```bash
node claude-skills/refresher-study/tools/bundle-page.mjs
```

Type check it with `npx tsc -p claude-skills/refresher-study/page --noEmit`.

## Regular Claude chat

Zip the folder for upload under the app's skills settings (the chat needs code
execution so it can run `build.mjs`):

```bash
mkdir -p claude-skills/dist && (cd claude-skills && zip -r dist/refresher-study.zip refresher-study -x "refresher-study/__tests__/*" "refresher-study/tools/*" "refresher-study/page/*")
```
