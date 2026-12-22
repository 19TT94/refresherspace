# refresher-study

Claude skill for studying a Refresher Space deck offline. Install by copying or
symlinking this folder to `~/.claude/skills/refresher-study/`:

```bash
ln -s "$(pwd)" ~/.claude/skills/refresher-study
```

Then in Claude: attach a deck export and say "study this deck". Tests live in
`__tests__/` and run with `npm test` from the repo root.

## Regular Claude chat

Zip the folder for upload under the app's skills settings (the chat needs code
execution so it can run `build.mjs`):

```bash
mkdir -p claude-skills/dist && (cd claude-skills && zip -r dist/refresher-study.zip refresher-study -x "refresher-study/__tests__/*" "refresher-study/tools/*")
```
