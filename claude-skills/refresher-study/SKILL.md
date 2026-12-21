---
name: refresher-study
description: >-
  Runs a Refresher Space study session inside Claude: builds one offline HTML
  study page from a deck export JSON (a local file in Claude Code, an artifact in
  regular chat), then acts as the grader while the user
  answers aloud or in text, and fixes cards in place when the user agrees. Use when
  the user says "study", "quiz me on my deck", or attaches or pastes a
  Refresher Space deck JSON (version 1 export) to practice or fix cards.
---

# Refresher study

Practice a Refresher Space deck without the app's AI grader. The page shows the
cards and shows grades and edits. You are the grader and the one who drives it.

## 1. Build the page

You drive the session from chat. The page is a display-only version of the app's
practice mode: same flip card, theme and Markdown rendering (raw HTML in a card
shows as text, as in the app), and the same "Agent check" panel showing the
user's answer, your verdict and feedback. It has no inputs or buttons. Click or
Space flips, arrow keys move, `#N` in the address opens card N. A graded card
opens on its back so the answer and verdict are visible.

1. Get the deck JSON: a pasted or attached Refresher Space export (View JSON /
   Export JSON, `{ "version": 1, "deck": { ... } }`). Save it to a file if it
   was pasted.
2. Keep a `session.json` as you go, in the working folder:
   `{ "edits": { "<cardId>": { "front": "...", "back": "..." } },
   "grades": [{ "cardId", "verdict": "pass" | "fail", "at": ISO,
   "answer": "what the user said", "feedback": "your one sentence" }],
   "current": <card number to show, 1-based> }`.
3. Build or rebuild the page whenever you want the user to see something new
   (first card, an applied edit, new grades). No server, no network. It needs
   Node; check with `node --version`.

   ```bash
   node <skill-dir>/build.mjs deck.json refresher-study.html session.json [--reload]
   ```

   It refuses a deck where any card lacks an `id`. Tell the user and stop; do
   not invent ids, because the app would then lose that card's progress.
4. Show it, depending on where you are running:
   - **Claude Code (files on the user's machine):** build with `--reload`. Tell
     the user to open `refresher-study.html` once. It reloads itself every few
     seconds, so after each rebuild it moves to `current` by itself (set
     `current` whenever you move to another card, or you will leave them on the
     old one).
   - **Regular chat (a sandbox, no access to the user's disk):** build without
     `--reload`, then present the HTML as an artifact and republish the same
     artifact after each step (new card, edit, grade) so the user sees the
     update. If you cannot run Node, tell the user and write the HTML yourself
     from `template.html`, filling in the deck JSON and rendering the Markdown.
   Edits show with an "Edited" badge and grades show under the card.

## 2. Grade as you go

**Record before you speak.** The page shows only what you write into
`session.json` and rebuild or republish. It cannot grade or reveal the back on
its own, and a verdict said aloud never reaches it. So for every answer, in the
same turn and before you give the verdict: write the grade (and any confirmed
edit) to `session.json`, rebuild/republish the page, then say the verdict. If
you are in a voice or hands-free mode and cannot run commands in that turn, say
so and do not move on until the page has been updated. The footer on the page
("Page updated 10:32:05 · 1 of 5 graded · waiting for your answer") tells the
user whether it has caught up with you.

**Advance before you ask.** Grading a card is two writes, not one: record the
grade, and set `current` to the next card (the next ungraded one), in the same
`session.json` update and the same rebuild/republish. Only after the page shows
the next card do you speak.

**Say it aloud; don't assume they can see the page.** The user may be listening
only. After each answer, say the verdict and your one-sentence feedback, then
read the card's back aloud (a short spoken version if it is long or has code),
and only then read the next card's front as the question. Never ask a question
whose card the page is not showing. After the last card there is
no next one: leave `current` on it and move to the end of session.

The user works through the cards on the page and answers to you, aloud or in
text. For each answer, grade it with this rubric (the same one the app's
grader uses, in `src/agent/grade.ts`):

<!-- GRADER PROMPT: swap this block to compare grading behaviour -->
> You grade a learner's answer to a flashcard. The card back is the ground
> truth. Be lenient on wording and strict on substance: pass only if the answer
> says the same thing as the back.
<!-- END GRADER PROMPT -->

Unlike the app, reply in plain words, not JSON: say **correct** or **incorrect**
and give one short sentence of feedback. Then record the user's answer, your verdict and your feedback sentence in
`session.json` and rebuild, so the page shows them under the card (the user can
overrule you).

- Use the card's back first; use the exam guide when the back is thin or you
  need to settle a close call. Do not grade against a back that looks wrong.
- Never reveal the back before the user has answered, unless they ask.
- Verdicts are only **pass** or **fail**, never "partial". For a close call, pick
  one by the rubric, say why in the feedback sentence, and let the user overrule.
- If the user disagrees with a verdict, their call stands.
- To edit a card, agree the new front/back in chat, then put it in `session.json` `edits` and rebuild.

## 3. Fix cards in place

When a card has a problem (a front that assumes missing context, a back that
mixes a definition with a "why", stale facts, lost formatting such as asterisks
in globs), propose the exact new front/back in chat. When the user says yes,
write it to `session.json` `edits` and rebuild right away; do not keep a list of
notes. Then carry on with the card.

## 4. End of session

1. List the cards you edited (card id, new front's first line) and the grades.
2. Write the export and give the user the file:

   ```bash
   node <skill-dir>/export.mjs deck.json session.json deck-session.json
   ```

   In regular chat, give the user that file to download. Without Node, write
   the same JSON yourself: the deck with edits applied, plus
   `"session": { "grades": [...] }`; never change card ids.

   It is a normal deck export with edits applied plus a `session` block
   (each answer and verdict by card id). Card ids are unchanged.
3. Say what is not automatic: the app's Import JSON **replaces** the open deck's
   cards, keeps progress for cards whose ids are unchanged, and ignores the
   `session` block (the later import tool will apply grades). Before the first real import, back up the deck JSON and the
   `refresherspace-store`, `refresherspace-attempts` and `refresherspace-notes`
   localStorage keys (the app's own notes) (or the Supabase rows), and try a small import into a
   throwaway deck first.

## Files

- `build.mjs`: `node build.mjs deck.json out.html [session.json] [--reload]`
- `export.mjs`: `node export.mjs deck.json session.json out.json`
- `template.html`: the page (inline CSS and JS, no external assets)
- `lib/session.js`: edit/export logic (tested); `lib/markdown.bundle.mjs`: the app's Markdown pipeline, prebundled (rebuild with `node tools/bundle-markdown.mjs` from the repo root)
