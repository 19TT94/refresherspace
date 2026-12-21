import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import styled from 'styled-components'

// Hooks
import { useAsyncData } from '../hooks/useAsyncData'
import { useStorage } from '../hooks/useStorage'

// Components
import ResponsePanel from '../components/ResponsePanel'
import {
  BackLink,
  Button,
  Card,
  DismissibleHint,
  EmptyState,
  FlipCard,
  Markdown,
  Page,
  PageHeader,
  Panel,
  PanelTitle,
  IconButton,
  StatusMessage,
} from '../components/ui'

// Agent
import { gradeAnswer } from '../agent/grade'
import { askHint } from '../agent/hint'
import type { GradeResult } from '../agent/grade'

// Types
import type { AttemptSource, AttemptVerdict } from '../types/attempt'
import type { Deck, Flashcard } from '../types/deck'
import type { Note } from '../types/note'

const shuffleCards = (cards: Flashcard[]) => {
  const next = [...cards]
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[next[index], next[swapIndex]] = [next[swapIndex], next[index]]
  }
  return next
}

const ChatIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
)

const NoteCountIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
    <path d="M14 3v6h6M8 13h8M8 17h5" />
  </svg>
)

interface PracticeSessionProps {
  deck: Deck
  initialMarks: Record<string, AttemptVerdict>
  initialOpenNotes: Record<string, Note[]>
}

const PracticeSession = ({
  deck,
  initialMarks,
  initialOpenNotes,
}: PracticeSessionProps) => {
  const navigate = useNavigate()
  const storage = useStorage()

  const [order, setOrder] = useState<Flashcard[]>(() =>
    shuffleCards(deck.cards),
  )
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [finished, setFinished] = useState(false)
  const [marks, setMarks] =
    useState<Record<string, AttemptVerdict>>(initialMarks)
  const [changingId, setChangingId] = useState<string | null>(null)
  const [openNotes, setOpenNotes] = useState(initialOpenNotes)
  const [saveFailed, setSaveFailed] = useState(false)
  const [passStartedAt, setPassStartedAt] = useState(() =>
    new Date().toISOString(),
  )

  const card = order[index]
  const total = order.length
  const correctCount = Object.values(marks).filter((v) => v === 'pass').length
  const incorrectCount = Object.values(marks).filter((v) => v === 'fail').length
  const practicedCount = correctCount + incorrectCount

  const restart = useCallback(() => {
    if (!deck) return
    setOrder(shuffleCards(deck.cards))
    setIndex(0)
    setFlipped(false)
    setFinished(false)
    setPassStartedAt(new Date().toISOString())
    setChangingId(null)
  }, [deck])

  const mark = (verdict: AttemptVerdict, source: AttemptSource) => {
    if (!deck || !card) return
    storage
      .recordAttempt(
        {
          deckId: deck.id,
          cardId: card.id,
          at: new Date().toISOString(),
          verdict,
          source,
        },
        passStartedAt,
      )
      .then(
        () => setSaveFailed(false),
        (error: unknown) => {
          console.error(error)
          setSaveFailed(true)
        },
      )
    setMarks((current) => ({ ...current, [card.id]: verdict }))
    setChangingId(null)
  }

  const [checking, setChecking] = useState(false)
  const [grade, setGrade] = useState<GradeResult | null>(null)
  const [submittedAnswer, setSubmittedAnswer] = useState('')
  const [responseOpen, setResponseOpen] = useState(true)
  const closeResponse = useCallback(() => setResponseOpen(false), [])
  const [gradeError, setGradeError] = useState<string | null>(null)

  useEffect(() => {
    setGrade(null)
    setGradeError(null)
    setSubmittedAnswer('')
    setResponseOpen(true)
  }, [card?.id])

  const submitAnswer = async (answer: string) => {
    if (!card || checking) return
    setChecking(true)
    setResponseOpen(false)
    setSubmittedAnswer(answer)
    setFlipped(true)
    setGrade(null)
    setGradeError(null)
    try {
      const result = await gradeAnswer({
        front: card.front,
        back: card.back,
        answer,
      })
      setGrade(result)
      mark(result.pass ? 'pass' : 'fail', 'agent')
    } catch (error) {
      setGradeError(
        error instanceof Error ? error.message : 'Could not check the answer.',
      )
    } finally {
      setChecking(false)
    }
  }

  const goNext = useCallback(() => {
    if (index >= total - 1) {
      setFinished(true)
      setFlipped(false)
      return
    }
    setIndex((current) => current + 1)
    setFlipped(false)
  }, [index, total])

  const goPrevious = useCallback(() => {
    if (finished) {
      setFinished(false)
      setIndex(total - 1)
      setFlipped(false)
      return
    }
    if (index <= 0) return
    setIndex((current) => current - 1)
    setFlipped(false)
  }, [finished, index, total])

  const toggleFlip = useCallback(() => {
    if (finished || !card) return
    setFlipped((value) => !value)
  }, [card, finished])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement) {
        const tag = event.target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
        if (event.target.closest('form')) return
      }

      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault()
        toggleFlip()
        return
      }

      if (event.key === 'ArrowRight' || event.key === 'j') {
        event.preventDefault()
        if (!finished) goNext()
        return
      }

      if (event.key === 'ArrowLeft' || event.key === 'k') {
        event.preventDefault()
        goPrevious()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [finished, goNext, goPrevious, toggleFlip])

  if (total === 0) {
    return (
      <Page>
        <PageHeader>
          <BackLink to={`/decks/${deck.id}`}>← Edit deck</BackLink>
          <Brand>{deck.title || 'Untitled deck'}</Brand>
        </PageHeader>
        <EmptyState>
          <p>This deck has no cards to practice yet.</p>
          <Button
            type="button"
            variant="primary"
            onClick={() => navigate(`/decks/${deck.id}`)}
          >
            Add cards
          </Button>
        </EmptyState>
      </Page>
    )
  }

  return (
    <Page>
      <PageHeader>
        <NavRow>
          <BackLink to={`/decks/${deck.id}`}>← Edit deck</BackLink>
          <BackLink to="/">Decks</BackLink>
        </NavRow>
        <TitleRow>
          <div>
            <Brand>{deck.title || 'Untitled deck'}</Brand>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={restart}>
            Shuffle & restart
          </Button>
        </TitleRow>
      </PageHeader>

      {saveFailed && (
        <StatusMessage $tone="danger">
          Could not save your changes.
        </StatusMessage>
      )}

      <Session>
        {finished ? (
          <FinishedPanel>
            <FinishedTitle>Session complete</FinishedTitle>
            <FinishedCopy>
              You reviewed all {total} cards in this deck.
            </FinishedCopy>
            <Tally>
              <span>{correctCount} correct</span>
              <span>{incorrectCount} incorrect</span>
              <span>{total - correctCount - incorrectCount} unmarked</span>
            </Tally>
            <FinishedActions>
              <Button type="button" variant="primary" onClick={restart}>
                Practice again
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate(`/decks/${deck.id}`)}
              >
                Edit deck
              </Button>
            </FinishedActions>
          </FinishedPanel>
        ) : (
          <>
            <SessionBar>
              <Progress aria-live="polite">
                <span>
                  {practicedCount} of {total} completed
                </span>
                {practicedCount > 0 && (
                  <>
                    {' · '}
                    <span>
                      {Math.round((correctCount / practicedCount) * 100)}%
                      correct
                    </span>
                  </>
                )}
              </Progress>
              <DismissibleHint id="practice-keys">
                Space / Enter flips · ← → moves between cards
              </DismissibleHint>
            </SessionBar>

            <CardWrap>
              {(openNotes[card.id]?.length ?? 0) > 0 && (
                <NoteCount
                  title={`${openNotes[card.id].length} open ${openNotes[card.id].length === 1 ? 'note' : 'notes'} on this card`}
                >
                  <NoteCountIcon />
                  {openNotes[card.id].length}
                </NoteCount>
              )}
              <FlipCard
                flipped={flipped}
                onToggle={toggleFlip}
                front={
                  <Markdown emptyLabel="Front is empty">{card.front}</Markdown>
                }
                back={
                  <Markdown emptyLabel="Back is empty">{card.back}</Markdown>
                }
              />
            </CardWrap>

            {flipped && (
              <Panel>
                {(checking || grade || gradeError) && (
                  <>
                    <PanelTitle>Agent check</PanelTitle>
                    {submittedAnswer && (
                      <SubmittedAnswer>
                        <span>Your answer</span>
                        {submittedAnswer}
                      </SubmittedAnswer>
                    )}
                    {checking && <FeedbackText>Checking…</FeedbackText>}
                    {grade && (
                      <FeedbackText role="status">
                        <strong>{grade.pass ? 'Correct' : 'Incorrect'}</strong>
                        <span>{grade.feedback}</span>
                      </FeedbackText>
                    )}
                    {gradeError && (
                      <FeedbackError role="alert">{gradeError}</FeedbackError>
                    )}
                  </>
                )}
                {marks[card.id] && changingId !== card.id ? (
                  <MarkRow>
                    <MarkStatus role="status">
                      {marks[card.id] === 'pass'
                        ? 'Marked correct'
                        : 'Marked incorrect'}
                    </MarkStatus>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setChangingId(card.id)}
                    >
                      Change
                    </Button>
                  </MarkRow>
                ) : (
                  <MarkRow>
                    <MarkLabel>How did you do?</MarkLabel>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => mark('pass', 'manual')}
                    >
                      Mark correct
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => mark('fail', 'manual')}
                    >
                      Mark incorrect
                    </Button>
                  </MarkRow>
                )}
              </Panel>
            )}

            {responseOpen && (
              <ResponsePanel
                title="Your response"
                inputLabel="Your answer"
                submitLabel="Check"
                dictation
                askLabel="Ask a question"
                onSubmit={submitAnswer}
                onAsk={(question) =>
                  askHint({ front: card.front, back: card.back, question })
                }
                noteLabel="Save as note"
                onNote={async (text) => {
                  const note = await storage.addNote(deck.id, card.id, text)
                  setOpenNotes((current) => ({
                    ...current,
                    [card.id]: [...(current[card.id] ?? []), note],
                  }))
                }}
                busy={checking}
                resetKey={card.id}
                onClose={closeResponse}
              />
            )}

            <Controls>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={goPrevious}
                disabled={index === 0}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={toggleFlip}
                aria-pressed={flipped}
              >
                Flip
              </Button>
              <Button type="button" variant="primary" onClick={goNext}>
                {index >= total - 1 ? 'Finish' : 'Next'}
              </Button>
              <ResponseToggle
                type="button"
                variant={responseOpen ? 'primary' : 'secondary'}
                size="sm"
                aria-label="Check my answer with the agent"
                aria-expanded={responseOpen}
                onClick={() => setResponseOpen((current) => !current)}
              >
                <ChatIcon />
              </ResponseToggle>
            </Controls>
          </>
        )}
      </Session>
    </Page>
  )
}

const PracticePage = () => {
  const { deckId = '' } = useParams()
  const storage = useStorage()
  const { data, loading, failed } = useAsyncData(async () => {
    const deck = await storage.getDeck(deckId)
    if (!deck) return undefined
    const [marks, openNotes] = await Promise.all([
      storage.latestVerdicts(
        deck.id,
        deck.cards.map((item) => item.id),
      ),
      storage.openNotesByCard(deck.id),
    ])
    return { deck, marks, openNotes }
  }, deckId)

  if (failed) {
    return (
      <Page>
        <StatusMessage $tone="danger">Could not load this deck.</StatusMessage>
      </Page>
    )
  }

  if (loading) {
    return (
      <Page>
        <StatusMessage>Loading…</StatusMessage>
      </Page>
    )
  }

  if (!data) {
    return <Navigate to="/" replace />
  }

  return (
    <PracticeSession
      key={deckId}
      deck={data.deck}
      initialMarks={data.marks}
      initialOpenNotes={data.openNotes}
    />
  )
}

export default PracticePage

// Style Overrides
const NavRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[4]};
`

const TitleRow = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[4]};
  flex-wrap: wrap;
`

const Brand = styled.h1`
  margin: 0 0 ${({ theme }) => theme.spacing[1]};
  font-size: ${({ theme }) => theme.fontSizes['2xl']};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  letter-spacing: -0.03em;
  color: ${({ theme }) => theme.colors.text};
`

const Session = styled(Card)`
  flex: 1;
  min-height: 0;
  padding: ${({ theme }) => theme.spacing[5]};
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
`

const SessionBar = styled.div`
  flex-shrink: 0;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  flex-wrap: wrap;
`

const Progress = styled.p`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.sm};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  color: ${({ theme }) => theme.colors.muted};
`

const CardWrap = styled.div`
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
`

const NoteCount = styled.span`
  position: absolute;
  top: ${({ theme }) => theme.spacing[2]};
  right: ${({ theme }) => theme.spacing[2]};
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.125rem 0.5rem;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.primarySoft};
  color: ${({ theme }) => theme.colors.primary};
  font-size: ${({ theme }) => theme.fontSizes.xs};
  font-weight: ${({ theme }) => theme.fontWeights.medium};
`

const Controls = styled.div`
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[3]};
  flex-wrap: wrap;
`

const ResponseToggle = styled(IconButton)`
  position: absolute;
  right: 0;
`

const FinishedPanel = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[4]};
  text-align: center;
  padding: ${({ theme }) => theme.spacing[6]} ${({ theme }) => theme.spacing[4]};
`

const FinishedTitle = styled.h2`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.xl};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
`

const FinishedCopy = styled.p`
  margin: 0;
  max-width: 24rem;
  color: ${({ theme }) => theme.colors.muted};
`

const FinishedActions = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[3]};
  flex-wrap: wrap;
  justify-content: center;
`

const FeedbackText = styled.p`
  margin: 0;
  display: flex;
  gap: ${({ theme }) => theme.spacing[2]};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  color: ${({ theme }) => theme.colors.text};
`

const FeedbackError = styled.p`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.sm};
  color: ${({ theme }) => theme.colors.danger};
`

const SubmittedAnswer = styled.blockquote`
  margin: 0;
  padding: ${({ theme }) => `${theme.spacing[1]} ${theme.spacing[3]}`};
  border-left: 3px solid ${({ theme }) => theme.colors.border};
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  font-size: ${({ theme }) => theme.fontSizes.sm};
  color: ${({ theme }) => theme.colors.text};
  white-space: pre-wrap;
  overflow-wrap: anywhere;

  span {
    font-size: ${({ theme }) => theme.fontSizes.xs};
    color: ${({ theme }) => theme.colors.muted};
  }
`

const MarkRow = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[2]};
`

const MarkStatus = styled.span`
  font-size: ${({ theme }) => theme.fontSizes.sm};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  color: ${({ theme }) => theme.colors.text};
`

const MarkLabel = styled.span`
  font-size: ${({ theme }) => theme.fontSizes.sm};
  color: ${({ theme }) => theme.colors.muted};
`

const Tally = styled.p`
  margin: 0;
  display: flex;
  gap: ${({ theme }) => theme.spacing[4]};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  color: ${({ theme }) => theme.colors.text};
`
