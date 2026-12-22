import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import styled from 'styled-components'

// Hooks
import { useDeckEditor } from '../hooks/useDeckEditor'
import { useStorage } from '../hooks/useStorage'

// Components
import CardEditor from '../components/CardEditor'
import ChatDrawer from '../components/ChatDrawer'
import JsonPreview from '../components/JsonPreview'
import {
  BackLink,
  Button,
  Card,
  Modal,
  Page,
  PageHeader,
  SearchSelect,
  StatusMessage,
} from '../components/ui'

// Utils
import { parseDeckExport } from '../lib/deckJson'
import { loadSessionResults, parseGrades } from '../lib/sessionResults'

// Types
import type { Flashcard } from '../types/deck'
import type { Note } from '../types/note'

const cardOptionLabel = (card: Flashcard, index: number) => {
  const preview = (card.frontPlain || card.front).replace(/\s+/g, ' ').trim()
  if (!preview) return `Card ${index + 1} — Empty`
  const clipped = preview.slice(0, 72)
  return `Card ${index + 1} — ${clipped}${preview.length > 72 ? '…' : ''}`
}

const CardBuilderPage = () => {
  const { deckId = '' } = useParams()
  const navigate = useNavigate()
  const storage = useStorage()

  const {
    deck,
    loading,
    loadFailed,
    saveFailed,
    json,
    copyStatus,
    updateCard,
    addCard,
    removeCard,
    copyJson,
    downloadJson,
    importJson,
  } = useDeckEditor(deckId)

  const [jsonModalOpen, setJsonModalOpen] = useState(false)
  const [agentOpen, setAgentOpen] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [resultsStatus, setResultsStatus] = useState<string | null>(null)
  // A chosen file that holds both cards and results, awaiting a choice
  const [choiceFile, setChoiceFile] = useState<File | null>(null)
  // Blocks a second import, which could save every result twice
  const [importing, setImporting] = useState(false)
  const [activeCardId, setActiveCardId] = useState('')
  const [cardQuery, setCardQuery] = useState('')
  const [editorMode, setEditorMode] = useState<'edit' | 'preview'>('preview')
  const [onlyWithNotes, setOnlyWithNotes] = useState(false)
  const [notesByCard, setNotesByCard] = useState<Record<string, Note[]> | null>(
    null,
  )
  const [notesFailed, setNotesFailed] = useState(false)
  const [noteActionFailed, setNoteActionFailed] = useState(false)

  const loadNotes = useCallback(async () => {
    try {
      const notes = await storage.openNotesByCard(deckId)
      setNotesByCard(notes)
      return notes
    } catch (error) {
      console.error(error)
      setNotesFailed(true)
      return {}
    }
  }, [storage, deckId])

  useEffect(() => {
    loadNotes()
  }, [loadNotes])

  const fileInputRef = useRef<HTMLInputElement>(null)

  // Set the active card to the first card in the deck if no active card is set
  useEffect(() => {
    if (!deck) return
    setActiveCardId((current) =>
      deck.cards.some((card) => card.id === current)
        ? current
        : (deck.cards[0]?.id ?? ''),
    )
  }, [deck])

  const activeIndex = useMemo(() => {
    if (!deck) return -1
    return deck.cards.findIndex((card) => card.id === activeCardId)
  }, [deck, activeCardId])

  const activeCard =
    deck && activeIndex >= 0 ? deck.cards[activeIndex] : deck?.cards[0]

  const openNotes = useMemo(() => notesByCard ?? {}, [notesByCard])
  const notedCount = deck
    ? deck.cards.filter((card) => openNotes[card.id]?.length).length
    : 0

  // Cards reachable via the picker and Previous/Next (filtered when on)
  const navCards = useMemo(() => {
    if (!deck) return []
    return onlyWithNotes
      ? deck.cards.filter(
          (card) => openNotes[card.id]?.length || card.id === activeCardId,
        )
      : deck.cards
  }, [deck, onlyWithNotes, openNotes, activeCardId])

  // Map all cards in the deck for search select
  const allCards = useMemo(() => {
    if (!deck || !activeCard) return []
    return deck.cards
      .map((card, index) => ({ card, index }))
      .filter(({ card }) => card.id !== activeCard.id)
      .filter(({ card }) => !onlyWithNotes || openNotes[card.id]?.length)
      .map(({ card, index }) => ({
        value: card.id,
        label: `${openNotes[card.id]?.length ? '● ' : ''}${cardOptionLabel(card, index)}`,
        keywords: `${card.frontPlain} ${card.backPlain} ${card.front} ${card.back}`,
      }))
  }, [deck, activeCard, onlyWithNotes, openNotes])

  if (loadFailed || notesFailed) {
    return (
      <Page>
        <StatusMessage $tone="danger">Could not load this deck.</StatusMessage>
      </Page>
    )
  }

  if (loading || notesByCard === null) {
    return (
      <Page>
        <StatusMessage>Loading…</StatusMessage>
      </Page>
    )
  }

  if (!deck || !activeCard) {
    return <Navigate to="/" replace />
  }

  // Resolved index of the active card in the deck (used for navigation)
  const resolvedIndex =
    activeIndex >= 0
      ? activeIndex
      : deck.cards.findIndex((card) => card.id === activeCard.id)

  const handleImportClick = () => {
    setImportError(null)
    setResultsStatus(null)
    fileInputRef.current?.click()
  }

  const loadResults = async (file: File) => {
    const result = await loadSessionResults(file, deck.id, storage)
    if (!result.ok) {
      setImportError(result.error)
      return
    }

    const { added, skipped } = result
    setResultsStatus(
      `Loaded ${added} new ${added === 1 ? 'result' : 'results'}.` +
        (skipped > 0 ? ` Skipped ${skipped} for cards not in this deck.` : ''),
    )
  }

  const runImportChoice = async (choice: 'both' | 'cards' | 'results') => {
    const file = choiceFile
    setChoiceFile(null)
    if (!file) return

    try {
      if (choice !== 'results') {
        // Cards first, so grades for cards the file adds are not skipped
        const imported = await importJson(await file.text())
        if (!imported.ok) {
          setImportError(imported.error)
          return
        }
      }
    } catch (error) {
      console.error(error)
      setImportError('Could not import that file.')
      return
    }

    if (choice === 'cards') return

    try {
      await loadResults(file)
    } catch (error) {
      console.error(error)
      setImportError(
        choice === 'both'
          ? 'Cards imported. The results could not be saved.'
          : 'Could not load those results.',
      )
    }
  }

  const handleImportChoice = async (choice: 'both' | 'cards' | 'results') => {
    setImporting(true)
    await runImportChoice(choice)
    setImporting(false)
  }

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setImporting(true)
    try {
      const raw = await file.text()
      if (parseDeckExport(raw).ok && parseGrades(raw)?.length) {
        setImportError(null)
        setChoiceFile(file)
        return
      }

      const result = await importJson(raw)
      if (!result.ok) {
        setImportError(result.error)
        return
      }

      setImportError(null)
      // The cards are in, but say so if the file's results were unusable
      if (JSON.parse(raw).session && !parseGrades(raw)) {
        setResultsStatus('Cards imported. The study results could not be read.')
      }
    } catch {
      setImportError('Could not read that file.')
    } finally {
      setImporting(false)
    }
  }

  const handleAddCard = () => {
    const id = addCard()
    setEditorMode('edit')
    setActiveCardId(id)
    setCardQuery('')
  }

  const handleRemoveCard = () => {
    const nextId =
      deck.cards[resolvedIndex + 1]?.id ?? deck.cards[resolvedIndex - 1]?.id
    removeCard(activeCard.id)
    setEditorMode('preview')
    if (nextId) setActiveCardId(nextId)
    setCardQuery('')
  }

  const handlePreviousCard = () => {
    const navIndex = navCards.findIndex((card) => card.id === activeCard.id)
    const previous = navCards[navIndex - 1]
    if (!previous) return
    setEditorMode('preview')
    setActiveCardId(previous.id)
    setCardQuery('')
  }

  const handleNextCard = () => {
    const navIndex = navCards.findIndex((card) => card.id === activeCard.id)
    const next = navCards[navIndex + 1]
    if (!next) return
    setEditorMode('preview')
    setActiveCardId(next.id)
    setCardQuery('')
  }

  return (
    // TODO: pass deck + apply-draft handlers once ChatDrawer can propose cards
    <ChatDrawer open={agentOpen} onClose={() => setAgentOpen(false)}>
      <Page>
        <PageHeader>
          <BackLink to="/">← Decks</BackLink>
          <TitleRow>
            <div>
              <Brand>{deck.title || 'Untitled deck'}</Brand>
            </div>
            <HeaderActions>
              <Button
                type="button"
                variant={agentOpen ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setAgentOpen((current) => !current)}
              >
                Agent
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => navigate(`/decks/${deck.id}/practice`)}
              >
                Practice
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleImportClick}
                disabled={importing}
              >
                Import JSON
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setJsonModalOpen(true)}
              >
                View JSON
              </Button>
              <HiddenFileInput
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
              />
            </HeaderActions>
          </TitleRow>
          {importError && <ImportError role="alert">{importError}</ImportError>}
          {resultsStatus && <StatusMessage>{resultsStatus}</StatusMessage>}
          {(saveFailed || noteActionFailed) && (
            <StatusMessage $tone="danger">
              Could not save your changes.
            </StatusMessage>
          )}
        </PageHeader>

        <EditorSection>
          <Toolbar>
            <CardPicker>
              <SearchSelect
                placeholder="Search other cards in this deck…"
                value={cardQuery}
                options={allCards}
                onChange={setCardQuery}
                onSelectOption={(option) => {
                  setEditorMode('preview')
                  setActiveCardId(option.value)
                  setCardQuery('')
                }}
                allowCreate={false}
                emptyMessage={
                  deck.cards.length <= 1
                    ? 'No other cards in this deck'
                    : 'No matching cards'
                }
                menuSize="lg"
              />
            </CardPicker>
            <Button
              type="button"
              variant={onlyWithNotes ? 'primary' : 'outline'}
              size="sm"
              aria-pressed={onlyWithNotes}
              onClick={async () => {
                const fresh = await loadNotes()
                if (!onlyWithNotes) {
                  const first = deck.cards.find((c) => fresh[c.id]?.length)
                  if (first) {
                    setEditorMode('preview')
                    setActiveCardId(first.id)
                  }
                }
                setOnlyWithNotes((current) => !current)
              }}
            >
              With open notes ({notedCount})
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleAddCard}
            >
              Add card
            </Button>
          </Toolbar>

          <ActiveEditor>
            <CardEditor
              key={`${activeCard.id}-${editorMode}`}
              card={activeCard}
              index={resolvedIndex}
              total={deck.cards.length}
              initialMode={editorMode}
              onChange={(patch) => updateCard(activeCard.id, patch)}
              onRemove={handleRemoveCard}
              onPreviousCard={handlePreviousCard}
              onNextCard={handleNextCard}
              notes={openNotes[activeCard.id]}
              onResolveNote={async (noteId) => {
                try {
                  await storage.markNoteDone(noteId)
                  setNoteActionFailed(false)
                } catch (error) {
                  console.error(error)
                  setNoteActionFailed(true)
                }
                await loadNotes()
              }}
              hasPrevious={
                navCards.findIndex((c) => c.id === activeCard.id) > 0
              }
              hasNext={
                navCards.findIndex((c) => c.id === activeCard.id) <
                navCards.length - 1
              }
            />
          </ActiveEditor>
        </EditorSection>

        <Modal
          open={choiceFile !== null}
          title="Import study file"
          onClose={() => setChoiceFile(null)}
        >
          <ModalText>
            This file has cards and study results. Importing the cards replaces
            the ones in this deck.
          </ModalText>
          <ModalActions>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setChoiceFile(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => handleImportChoice('results')}
            >
              Results only
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => handleImportChoice('cards')}
            >
              Cards only
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => handleImportChoice('both')}
            >
              Both
            </Button>
          </ModalActions>
        </Modal>

        <Modal
          open={jsonModalOpen}
          title="JSON output"
          onClose={() => setJsonModalOpen(false)}
          maxWidth="40rem"
        >
          <JsonPreview
            json={json}
            copyStatus={copyStatus}
            onCopy={copyJson}
            onDownload={downloadJson}
          />
        </Modal>
      </Page>
    </ChatDrawer>
  )
}

export default CardBuilderPage

// Style Overrides

const TitleRow = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[4]};
  flex-wrap: wrap;
`

const HeaderActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[2]};
`

const HiddenFileInput = styled.input`
  display: none;
`

const ImportError = styled.p`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.sm};
  color: ${({ theme }) => theme.colors.danger};
`

const ModalText = styled.p`
  margin: 0 0 ${({ theme }) => theme.spacing[4]};
  color: ${({ theme }) => theme.colors.text};
`

const ModalActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing[2]};
`

const Brand = styled.h1`
  margin: 0 0 ${({ theme }) => theme.spacing[1]};
  font-size: ${({ theme }) => theme.fontSizes['2xl']};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  letter-spacing: -0.03em;
  color: ${({ theme }) => theme.colors.text};
`

const EditorSection = styled(Card)`
  flex: 1;
  min-height: 0;
  padding: ${({ theme }) => theme.spacing[5]};
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
`

const Toolbar = styled.div`
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  display: flex;
  align-items: flex-end;
  gap: ${({ theme }) => theme.spacing[3]};
  flex-wrap: wrap;
`

const CardPicker = styled.div`
  flex: 1;
  min-width: min(100%, 16rem);
`

const ActiveEditor = styled.div`
  flex: 1;
  min-height: 22rem;
  display: flex;
  flex-direction: column;
`
