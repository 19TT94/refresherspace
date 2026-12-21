import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

// Hooks
import { useAsyncData } from './useAsyncData'
import { useStorage } from './useStorage'

// Utils
import { createEmptyCard } from '../lib/cards'
import {
  downloadDeckJson,
  importDeckFromJson,
  serializeDeck,
} from '../lib/deckJson'
import { applyMarkdownPatch } from '../lib/markdown'

// Types
import type { Deck, Flashcard } from '../types/deck'

export const useDeckEditor = (deckId: string) => {
  const storage = useStorage()
  const loaded = useAsyncData(async () => {
    const [deck, collections] = await Promise.all([
      storage.getDeck(deckId),
      storage.listCollections(),
    ])
    const collection = collections.find(
      (item) => item.id === deck?.collectionId,
    )
    return { deck, collectionName: collection?.name ?? 'Default' }
  }, deckId)

  // Edits made here win over the loaded copy until the deck is reloaded.
  const [edited, setEdited] = useState<{ id: string; deck: Deck } | null>(null)
  const deck = edited?.id === deckId ? edited.deck : (loaded.data?.deck ?? null)
  const collectionName = loaded.data?.collectionName ?? 'Default'

  const [saveFailed, setSaveFailed] = useState(false)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>(
    'idle',
  )

  const latest = useRef<Deck | null>(null)
  useEffect(() => {
    latest.current = deck
  }, [deck])

  const persist = useCallback(
    (updater: (current: Deck) => Deck) => {
      const current = latest.current
      if (!current) return
      const next = { ...updater(current), updatedAt: new Date().toISOString() }
      latest.current = next
      setEdited({ id: deckId, deck: next })
      storage.saveDeck(next).then(
        () => setSaveFailed(false),
        (error: unknown) => {
          console.error(error)
          setSaveFailed(true)
        },
      )
    },
    [deckId, storage],
  )

  const json = useMemo(
    () => (deck ? serializeDeck(deck, collectionName) : ''),
    [deck, collectionName],
  )

  const updateCard = useCallback(
    (cardId: string, patch: Partial<Pick<Flashcard, 'front' | 'back'>>) => {
      persist((current) => ({
        ...current,
        cards: current.cards.map((card) =>
          card.id === cardId ? applyMarkdownPatch(card, patch) : card,
        ),
      }))
    },
    [persist],
  )

  const addCard = useCallback(() => {
    const card = createEmptyCard()
    persist((current) => ({
      ...current,
      cards: [...current.cards, card],
    }))
    return card.id
  }, [persist])

  const removeCard = useCallback(
    (cardId: string) => {
      persist((current) => {
        if (current.cards.length <= 1) return current
        return {
          ...current,
          cards: current.cards.filter((card) => card.id !== cardId),
        }
      })
    },
    [persist],
  )

  const moveCard = useCallback(
    (cardId: string, direction: 'up' | 'down') => {
      persist((current) => {
        const index = current.cards.findIndex((card) => card.id === cardId)
        if (index === -1) return current

        const targetIndex = direction === 'up' ? index - 1 : index + 1
        if (targetIndex < 0 || targetIndex >= current.cards.length) {
          return current
        }

        const cards = [...current.cards]
        const [removed] = cards.splice(index, 1)
        cards.splice(targetIndex, 0, removed)

        return { ...current, cards }
      })
    },
    [persist],
  )

  const copyJson = useCallback(async () => {
    if (!deck) return
    try {
      await navigator.clipboard.writeText(serializeDeck(deck, collectionName))
      setCopyStatus('copied')
      window.setTimeout(() => setCopyStatus('idle'), 2000)
    } catch {
      setCopyStatus('error')
      window.setTimeout(() => setCopyStatus('idle'), 2000)
    }
  }, [deck, collectionName])

  const downloadJson = useCallback(() => {
    if (!deck) return
    downloadDeckJson(deck, collectionName)
  }, [deck, collectionName])

  const importJson = useCallback(
    async (raw: string) => {
      const result = await importDeckFromJson(raw, deckId, storage)
      if (result.ok) {
        setEdited(null)
        loaded.reload()
      }
      return result
    },
    [deckId, storage, loaded],
  )

  return {
    deck,
    collectionName,
    loading: loaded.loading,
    loadFailed: loaded.failed,
    saveFailed,
    json,
    copyStatus,
    updateCard,
    addCard,
    removeCard,
    moveCard,
    copyJson,
    downloadJson,
    importJson,
  }
}
