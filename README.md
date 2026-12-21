# Refresherspace

Web app for authoring flashcard decks and exporting them as JSON. Mobile study comes later.

## Stack

- React 19 + TypeScript
- Vite
- styled-components
- React Router
- localStorage for decks and collections

## Development

```bash
npm install
npm run dev # Vite process

```

The app runs at `http://localhost:5173`.

## Local Agent (Ollama)

Use `ollama serve` in another terminal to test agent locally

If you don't have Ollama:

```bash
brew install ollama          # or: brew install --cask ollama-app
ollama serve                 # skip if the Mac app is already running
ollama pull llama3.2         # once; then you can close that terminal
```

Then open a deck → **Agent** → send a message. The hardcoded model is `llama3.2` in `src/lib/ollamaChat.ts`.

### Claude instead of Ollama

For local testing, a script can answer the Agent drawer with Claude. It needs the [`claude` CLI](https://code.claude.com/docs/en/setup), installed and logged in.

```bash
npm run agent:claude   # alongside npm run dev
```

- It listens on Ollama's port (`11434`), so stop Ollama first. No app code changes; the drawer still says "Ollama".
- Messages are sent to Anthropic and count against your own usage.
- It defaults to Sonnet. To use another model: `CLAUDE_MODEL=haiku npm run agent:claude`.
- It is for your own machine only, not for serving other people.

## Deploying (Netlify)

`netlify.toml` holds the build settings (`npm run build`, publish `dist`, Node 22) and the single-page-app fallback, so deep links such as `/decks/<id>/practice` load on reload.

1. In Netlify, choose **Add new site → Import an existing project** and pick this GitHub repo.
2. Accept the detected settings (they come from `netlify.toml`) and deploy.
3. Every pull request then gets a deploy preview.

No environment variables are needed yet. Decks, practice results and notes still live in each browser's localStorage, so a deployed copy starts empty.

## Scripts

| Command                | Description                         |
| ---------------------- | ----------------------------------- |
| `npm run dev`          | Start Vite dev server               |
| `npm run agent:claude` | Answer the Agent drawer with Claude |
| `npm run build`        | Typecheck and build for production  |
| `npm run preview`      | Preview the production build        |
| `npm run lint`         | Run Oxlint                          |

## Project structure

```
refresherspace/
├── AGENTS.md             # Coding-agent entrypoint (labels, layout, deck-write policy)
├── docs/                 # Product scoping and format notes
├── .cursor/
│   ├── rules/            # Cursor-injected conventions
│   └── skills/           # Local Cursor skills
└── src/
    ├── components/       # Feature components + ui primitives
    ├── hooks/            # useDeckEditor
    ├── lib/              # Store + deck JSON helpers
    ├── pages/            # DeckManager, CardBuilder, Practice, ComponentLibrary
    ├── styles/           # theme, GlobalStyle
    └── types/            # Deck / collection types
```

## Current scope

- **Deck manager (`/`)** — create a deck with a title and target collection (search-select). Blank collection uses Default; a new name creates a collection.
- **Card builder (`/decks/:deckId`)** — edit cards as Markdown with flip + preview; **Import JSON** / **View JSON** (export includes plain-text fields for other apps).
- **Component library (`/components`)** — live showcase of theme tokens and shared UI primitives.

See `docs/` for product vision and roadmap.
