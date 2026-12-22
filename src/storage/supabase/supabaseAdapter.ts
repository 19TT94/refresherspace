import type { SupabaseClient } from '@supabase/supabase-js'

import { createEmptyCard, createId } from '../../lib/cards'
import { withPlainFields } from '../../lib/markdown'
import type { Attempt, AttemptVerdict } from '../../types/attempt'
import {
  DEFAULT_COLLECTION_NAME,
  type Collection,
  type Deck,
  type Flashcard,
} from '../../types/deck'
import type { Note } from '../../types/note'
import type { AppStorage } from '../types'

interface DeckRow {
  id: string
  collection_id: string
  title: string
  description: string
  cards: Flashcard[]
  updated_at: string
}

interface NoteRow {
  id: string
  deck_id: string
  card_id: string
  at: string
  text: string
  status: 'open' | 'done'
}

const toDeck = (row: DeckRow): Deck => ({
  id: row.id,
  title: row.title,
  description: row.description,
  collectionId: row.collection_id,
  cards: row.cards,
  updatedAt: row.updated_at,
})

const toDeckRow = (deck: Deck, userId: string) => ({
  user_id: userId,
  id: deck.id,
  collection_id: deck.collectionId,
  title: deck.title,
  description: deck.description,
  cards: deck.cards,
  updated_at: deck.updatedAt,
})

interface AttemptRow {
  deck_id: string
  card_id: string
  at: string
  verdict: AttemptVerdict
  source: Attempt['source']
}

const toAttempt = (row: AttemptRow): Attempt => ({
  deckId: row.deck_id,
  cardId: row.card_id,
  at: row.at,
  verdict: row.verdict,
  source: row.source,
})

const toNote = (row: NoteRow): Note => ({
  id: row.id,
  deckId: row.deck_id,
  cardId: row.card_id,
  at: row.at,
  text: row.text,
  status: row.status,
})

// Turns a Supabase result into its data, or throws the database's message so
// a failed call can never look like an empty result.
const unwrap = <T>(result: {
  data: T | null
  error: { message: string } | null
}): T => {
  if (result.error) throw new Error(result.error.message)
  return result.data as T
}

// The Supabase adapter. Rows belong to `userId`; row-level security enforces
// the same rule on the server.
export const createSupabaseAdapter = (
  client: SupabaseClient,
  userId: string,
): AppStorage => {
  const listCollections = async (): Promise<Collection[]> =>
    unwrap(
      await client
        .from('collections')
        .select('id, name')
        .eq('user_id', userId)
        .order('name'),
    )

  /** Empty name is Default; an existing name is reused; otherwise created. */
  const resolveCollection = async (input: string): Promise<Collection> => {
    const target = input.trim() || DEFAULT_COLLECTION_NAME
    const existing = (await listCollections()).find(
      (item) => item.name.toLowerCase() === target.toLowerCase(),
    )
    if (existing) return existing

    const collection: Collection = { id: createId(), name: target }
    unwrap(
      await client
        .from('collections')
        .insert({ user_id: userId, ...collection }),
    )
    return collection
  }

  const getDeck = async (deckId: string): Promise<Deck | undefined> => {
    const row = unwrap(
      await client
        .from('decks')
        .select('*')
        .eq('user_id', userId)
        .eq('id', deckId)
        .maybeSingle<DeckRow>(),
    )
    return row ? toDeck(row) : undefined
  }

  const saveDeck = async (deck: Deck) => {
    unwrap(await client.from('decks').upsert(toDeckRow(deck, userId)))
  }

  const toAttemptRow = (attempt: Attempt) => ({
    user_id: userId,
    deck_id: attempt.deckId,
    card_id: attempt.cardId,
    at: attempt.at,
    verdict: attempt.verdict,
    source: attempt.source,
  })

  return {
    listDecks: async () =>
      unwrap(
        await client
          .from('decks')
          .select('*')
          .eq('user_id', userId)
          .order('updated_at', { ascending: false })
          .returns<DeckRow[]>(),
      ).map(toDeck),
    listCollections,
    getDeck,
    createDeck: async (title, collectionName) => {
      const collection = await resolveCollection(collectionName)
      const deck: Deck = {
        id: createId(),
        title: title.trim(),
        description: '',
        collectionId: collection.id,
        cards: [createEmptyCard()],
        updatedAt: new Date().toISOString(),
      }
      await saveDeck(deck)
      return deck
    },
    saveDeck,
    replaceDeckFromExport: async (deckId, deckExport) => {
      if (!(await getDeck(deckId))) {
        throw new Error('Current deck was not found.')
      }
      const collection = await resolveCollection(
        deckExport.deck.collectionName?.trim() ?? '',
      )
      const deck: Deck = {
        id: deckId,
        title: deckExport.deck.title,
        description: deckExport.deck.description ?? '',
        collectionId: collection.id,
        cards:
          deckExport.deck.cards.length > 0
            ? deckExport.deck.cards.map((card) => withPlainFields(card))
            : [createEmptyCard()],
        updatedAt: new Date().toISOString(),
      }
      await saveDeck(deck)
      return deck
    },

    // TODO: make delete-then-insert one atomic call (a database function) if a
    // failed second step ever shows up as a lost mark.
    recordAttempt: async (attempt, passStartedAt) => {
      unwrap(
        await client
          .from('attempts')
          .delete()
          .eq('user_id', userId)
          .eq('deck_id', attempt.deckId)
          .eq('card_id', attempt.cardId)
          .gte('at', passStartedAt),
      )
      unwrap(await client.from('attempts').insert(toAttemptRow(attempt)))
    },
    appendAttempts: async (attempts) => {
      if (attempts.length === 0) return
      unwrap(await client.from('attempts').insert(attempts.map(toAttemptRow)))
    },
    // The server caps how many rows one request returns, so read until a page
    // comes back empty.
    listAttempts: async (deckId) => {
      const rows: AttemptRow[] = []
      for (;;) {
        const page = unwrap(
          await client
            .from('attempts')
            .select('deck_id, card_id, at, verdict, source')
            .eq('user_id', userId)
            .eq('deck_id', deckId)
            .order('id')
            .range(rows.length, rows.length + 999)
            .returns<AttemptRow[]>(),
        )
        if (page.length === 0) return rows.map(toAttempt)
        rows.push(...page)
      }
    },
    latestVerdicts: async (deckId, cardIds) => {
      if (cardIds.length === 0) return {}
      const rows = unwrap(
        await client
          .from('attempts')
          .select('card_id, verdict, at')
          .eq('user_id', userId)
          .eq('deck_id', deckId)
          .in('card_id', cardIds)
          .order('at', { ascending: true })
          .returns<{ card_id: string; verdict: AttemptVerdict }[]>(),
      )
      const latest: Record<string, AttemptVerdict> = {}
      for (const row of rows) latest[row.card_id] = row.verdict
      return latest
    },

    addNote: async (deckId, cardId, text) => {
      const note: Note = {
        id: createId(),
        deckId,
        cardId,
        at: new Date().toISOString(),
        text,
        status: 'open',
      }
      unwrap(
        await client.from('notes').insert({
          user_id: userId,
          id: note.id,
          deck_id: deckId,
          card_id: cardId,
          at: note.at,
          text,
          status: note.status,
        }),
      )
      return note
    },
    markNoteDone: async (noteId) => {
      unwrap(
        await client
          .from('notes')
          .update({ status: 'done' })
          .eq('user_id', userId)
          .eq('id', noteId),
      )
    },
    openNotesByCard: async (deckId) => {
      const rows = unwrap(
        await client
          .from('notes')
          .select('*')
          .eq('user_id', userId)
          .eq('deck_id', deckId)
          .eq('status', 'open')
          .order('at', { ascending: true })
          .returns<NoteRow[]>(),
      )
      const grouped: Record<string, Note[]> = {}
      for (const row of rows) (grouped[row.card_id] ??= []).push(toNote(row))
      return grouped
    },
  }
}
