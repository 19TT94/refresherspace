import { useState } from 'react'
import styled from 'styled-components'

// Components
import {
  Button,
  Card,
  DismissibleHint,
  FlipCard,
  IconButton,
  Markdown,
  Modal,
} from './ui'

// Types
import type { Flashcard } from '../types/deck'
import type { Note } from '../types/note'

type FaceMode = 'edit' | 'preview'

interface CardEditorProps {
  card: Flashcard
  index: number
  total: number
  initialMode?: FaceMode
  onChange: (patch: Partial<Pick<Flashcard, 'front' | 'back'>>) => void
  onRemove: () => void
  onPreviousCard: () => void
  onNextCard: () => void
  /** Open study notes for this card. */
  notes?: Note[]
  onResolveNote?: (noteId: string) => void
  /** Override prev/next availability (e.g. when filtered). */
  hasPrevious?: boolean
  hasNext?: boolean
}

const PencilIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
)

const TrashIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    <path d="M10 11v6" />
    <path d="M14 11v6" />
  </svg>
)

const CardEditor = ({
  card,
  index,
  total,
  initialMode = 'preview',
  onChange,
  onRemove,
  onPreviousCard,
  onNextCard,
  notes = [],
  onResolveNote,
  hasPrevious = index > 0,
  hasNext = index < total - 1,
}: CardEditorProps) => {
  const [flipped, setFlipped] = useState(false)
  const [mode, setMode] = useState<FaceMode>(initialMode)
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false)
  const sideLabel = flipped ? 'Back' : 'Front'
  const editing = mode === 'edit'
  const toggleFlip = () => setFlipped((value) => !value)

  const handleConfirmRemove = () => {
    setConfirmRemoveOpen(false)
    onRemove()
  }

  return (
    <EditorCard>
      <Header>
        <CardLabel>
          Card {index + 1}
          <SideBadge $flipped={flipped}>{sideLabel}</SideBadge>
          {notes.length > 0 && (
            <NoteBadge>
              {notes.length} open {notes.length === 1 ? 'note' : 'notes'}
            </NoteBadge>
          )}
        </CardLabel>
        <Actions>
          <IconButton
            type="button"
            variant={editing ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setMode(editing ? 'preview' : 'edit')}
            aria-pressed={editing}
            aria-label="Edit"
            title={editing ? 'Done editing' : 'Edit'}
          >
            <PencilIcon />
          </IconButton>
          <IconButton
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setConfirmRemoveOpen(true)}
            disabled={total <= 1}
            aria-label={`Remove card ${index + 1}`}
            title="Remove"
            $danger
          >
            <TrashIcon />
          </IconButton>
        </Actions>
      </Header>

      <FlipCard
        flipped={flipped}
        onToggle={toggleFlip}
        interactive={!editing}
        front={
          editing ? (
            <FaceTextarea
              aria-label={`Card ${index + 1} front markdown`}
              placeholder="Prompt — Markdown supported"
              value={card.front}
              onChange={(event) => onChange({ front: event.target.value })}
              tabIndex={flipped ? -1 : 0}
            />
          ) : (
            <Markdown emptyLabel="Front is empty">{card.front}</Markdown>
          )
        }
        back={
          editing ? (
            <FaceTextarea
              aria-label={`Card ${index + 1} back markdown`}
              placeholder="Answer — Markdown supported"
              value={card.back}
              onChange={(event) => onChange({ back: event.target.value })}
              tabIndex={flipped ? 0 : -1}
            />
          ) : (
            <Markdown emptyLabel="Back is empty">{card.back}</Markdown>
          )
        }
      />

      {notes.length > 0 && (
        <NoteList aria-label="Study notes">
          {notes.map((note) => (
            <NoteItem key={note.id}>
              <NoteText>{note.text}</NoteText>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onResolveNote?.(note.id)}
              >
                Done
              </Button>
            </NoteItem>
          ))}
        </NoteList>
      )}

      <Controls>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onPreviousCard}
          disabled={!hasPrevious}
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
        <Button
          type="button"
          variant="primary"
          onClick={onNextCard}
          disabled={!hasNext}
        >
          Next
        </Button>
      </Controls>

      <Footer>
        <DismissibleHint id="editor-markdown">
          Markdown supported when editing · JSON keeps plain text too.
        </DismissibleHint>
      </Footer>

      <Modal
        open={confirmRemoveOpen}
        title="Remove card?"
        onClose={() => setConfirmRemoveOpen(false)}
        maxWidth="24rem"
      >
        <ConfirmCopy>
          Card {index + 1} will be permanently removed from this deck.
        </ConfirmCopy>
        <ConfirmActions>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setConfirmRemoveOpen(false)}
          >
            Cancel
          </Button>
          <DangerButton type="button" size="sm" onClick={handleConfirmRemove}>
            Remove card
          </DangerButton>
        </ConfirmActions>
      </Modal>
    </EditorCard>
  )
}

export default CardEditor

// Style Overrides

const EditorCard = styled(Card)`
  flex: 1;
  min-height: 0;
  padding: ${({ theme }) => theme.spacing[4]};
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
`

const Header = styled.div`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  flex-wrap: wrap;
`

const CardLabel = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  color: ${({ theme }) => theme.colors.muted};
`

const SideBadge = styled.span<{ $flipped: boolean }>`
  display: inline-flex;
  align-items: center;
  padding: 0.125rem 0.5rem;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ $flipped, theme }) =>
    $flipped ? theme.colors.primarySoft : theme.colors.surfaceHover};
  color: ${({ $flipped, theme }) =>
    $flipped ? theme.colors.primary : theme.colors.text};
  font-size: ${({ theme }) => theme.fontSizes.xs};
  font-weight: ${({ theme }) => theme.fontWeights.medium};
`

const NoteBadge = styled.span`
  display: inline-flex;
  align-items: center;
  padding: 0.125rem 0.5rem;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.primarySoft};
  color: ${({ theme }) => theme.colors.primary};
  font-size: ${({ theme }) => theme.fontSizes.xs};
  font-weight: ${({ theme }) => theme.fontWeights.medium};
`

const NoteList = styled.ul`
  flex-shrink: 0;
  margin: 0;
  padding: ${({ theme }) => theme.spacing[3]};
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  border-radius: ${({ theme }) => theme.radii.md};
  border: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.background};
`

const NoteItem = styled.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
`

const NoteText = styled.span`
  font-size: ${({ theme }) => theme.fontSizes.sm};
  color: ${({ theme }) => theme.colors.text};
  overflow-wrap: anywhere;
`

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[1]};
`

const ConfirmCopy = styled.p`
  margin: 0 0 ${({ theme }) => theme.spacing[4]};
  color: ${({ theme }) => theme.colors.muted};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  line-height: 1.5;
`

const ConfirmActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing[2]};
  flex-wrap: wrap;
`

const DangerButton = styled(Button)`
  background-color: ${({ theme }) => theme.colors.danger};
  color: ${({ theme }) => theme.colors.tertiary};
  border: 1px solid transparent;

  &:hover:not(:disabled) {
    filter: brightness(0.92);
  }
`

const FaceTextarea = styled.textarea`
  flex: 1;
  width: 100%;
  min-height: 0;
  resize: none;
  border: 0;
  background: transparent;
  color: ${({ theme }) => theme.colors.text};
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  line-height: 1.5;
  padding: 0;

  &::placeholder {
    color: ${({ theme }) => theme.colors.muted};
    font-family: ${({ theme }) => theme.fonts.body};
  }

  &:focus {
    outline: none;
  }

  &:focus-visible {
    box-shadow: none;
  }
`

const Controls = styled.div`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[3]};
  flex-wrap: wrap;
`

const Footer = styled.div`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[3]};
  flex-wrap: wrap;
`
