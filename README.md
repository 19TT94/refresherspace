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

## Supabase (hosted storage, in progress)

The hosted tables live in `supabase/migrations/`. With the two variables below set, the app shows a **Sign in** button (email and password). Signed in, decks, practice results and notes are saved to your account and follow you across machines; signed out, or with the variables unset, the app uses browser storage as before. Existing local data is not uploaded yet.

Tables: `collections`, `decks` (cards stored as JSON), `attempts` and `notes`. Every row has a `user_id`, and row-level security lets a signed-in user reach only their own rows. A signed-out request reaches none. Primary keys include `user_id`, so two people can hold the same imported deck id.

One-time setup (in the Supabase dashboard):

1. Create a project and note the Project URL and the anon (publishable) key.
2. **Authentication → Users → Add user → Create new user**: enter your email and a password, and tick Auto Confirm User.
3. **Authentication → Sign In / Providers**: keep Email on and turn off **Allow new users to sign up**, so only users you create can sign in.
4. Apply the schema: paste `supabase/migrations/20261220000000_initial_schema.sql` into the SQL editor, or run `supabase link --project-ref <ref>` then `supabase db push`.

Connect the app with two variables (Project Settings → API): `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Put them in `.env.local` for local development and in Netlify under Site configuration → Environment variables, then redeploy.

Never put the service-role key in the app or in a `VITE_` variable. Only the anon key belongs in the browser, and it is safe only because of the row-level security above.

To re-check the security rules against a scratch database that already has the migration applied (for example `supabase start` then `supabase db reset`):

```bash
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql   # prints "RLS checks passed"
```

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
