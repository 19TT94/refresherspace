import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import styled, { keyframes } from 'styled-components'

// Hooks
import {
  acceptDictationNotice,
  hasAcceptedDictationNotice,
  useSpeechRecognition,
} from '../hooks/useSpeechRecognition'

// Components
import { Bubble, Button, IconButton, Panel, PanelTitle } from './ui'

interface ResponsePanelProps {
  /** Heading shown above the text box. */
  title: string
  /** Accessible name for the text box. */
  inputLabel: string
  /** Label for the primary submit action. */
  submitLabel: string
  onSubmit: (text: string) => void
  /** Optional secondary action: resolves to a reply shown above the input. */
  askLabel?: string
  onAsk?: (text: string) => Promise<string>
  /** Optional secondary action: saves the text as a note. */
  noteLabel?: string
  onNote?: (text: string) => void | Promise<void>
  /** Disables the actions while the caller is busy with the submission. */
  busy?: boolean
  /** Clears the text and reply when this value changes. */
  resetKey?: string
  /** Shows a mic button that dictates into the text box when supported. */
  dictation?: boolean
  /** Called when the panel should close (cancel, Escape, after a note). */
  onClose: () => void
}

const MicIcon = () => (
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
    <rect x="9" y="2" width="6" height="12" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v4" />
  </svg>
)

const QuestionIcon = () => (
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
    <circle cx="12" cy="12" r="10" />
    <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" />
  </svg>
)

const NoteIcon = () => (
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
    <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
    <path d="M14 3v6h6M8 13h8M8 17h5" />
  </svg>
)

const CheckIcon = () => (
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
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="m8 12 3 3 5-6" />
  </svg>
)

const ResponsePanel = ({
  title,
  inputLabel,
  submitLabel,
  onSubmit,
  askLabel,
  onAsk,
  noteLabel,
  onNote,
  busy = false,
  resetKey,
  dictation = false,
  onClose,
}: ResponsePanelProps) => {
  const [text, setText] = useState('')
  const [asking, setAsking] = useState(false)
  const [reply, setReply] = useState<string | null>(null)
  const [replyError, setReplyError] = useState<string | null>(null)
  const [noteSaved, setNoteSaved] = useState(false)

  const speech = useSpeechRecognition((transcript) =>
    setText((current) => (current ? `${current} ${transcript}` : transcript)),
  )
  const showMic = dictation && speech.supported
  const [noticeOpen, setNoticeOpen] = useState(false)

  const toggleDictation = () => {
    if (speech.listening) return speech.stop()
    if (!hasAcceptedDictationNotice()) return setNoticeOpen(true)
    speech.start()
  }

  const acceptNotice = () => {
    acceptDictationNotice()
    setNoticeOpen(false)
    speech.start()
  }

  const disabled = asking || busy || !text.trim()

  useEffect(() => {
    setReply(null)
    setReplyError(null)
    setNoteSaved(false)
    setText('')
  }, [resetKey])

  useEffect(() => {
    if (!noteSaved) return
    const timer = window.setTimeout(() => {
      setNoteSaved(false)
      onClose()
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [noteSaved, onClose])

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [onClose])

  const ask = async () => {
    if (disabled || !onAsk) return
    setAsking(true)
    setReply(null)
    setReplyError(null)
    try {
      setReply(await onAsk(text.trim()))
      setText('')
    } catch (error) {
      setReplyError(
        error instanceof Error ? error.message : 'Could not ask the agent.',
      )
    } finally {
      setAsking(false)
    }
  }

  const saveNote = async () => {
    if (disabled || !onNote) return
    setReplyError(null)
    try {
      await onNote(text.trim())
    } catch (error) {
      console.error(error)
      setReplyError('Could not save your note.')
      return
    }
    setText('')
    setReply(null)
    setNoteSaved(true)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (disabled) return
    onSubmit(text.trim())
  }

  return (
    <Form onSubmit={submit}>
      <Panel>
        <PanelTitle>{title}</PanelTitle>
        {asking && <ReplyBubble $tone="accent">Thinking…</ReplyBubble>}
        {reply && (
          <ReplyBubble $tone="accent" role="status">
            {reply}
          </ReplyBubble>
        )}
        {replyError && <ReplyError role="alert">{replyError}</ReplyError>}
        {noteSaved && (
          <ReplyBubble $tone="accent" role="status">
            Note saved
          </ReplyBubble>
        )}
        {noticeOpen && (
          <Notice role="status">
            <span>
              Dictated audio may leave your device. Chrome sends it to Google to
              be transcribed.
            </span>
            <NoticeActions>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setNoticeOpen(false)}
              >
                Not now
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={acceptNotice}
              >
                Accept
              </Button>
            </NoticeActions>
          </Notice>
        )}
        {speech.listening && (
          <Listening role="status">
            <Dot aria-hidden="true" />
            <span>Listening…</span>
            {speech.interim && <Heard>{speech.interim}</Heard>}
          </Listening>
        )}
        {speech.error && <ReplyError role="alert">{speech.error}</ReplyError>}
        <Input
          aria-label={inputLabel}
          rows={4}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setNoteSaved(false)
          }}
          autoFocus
        />
        <Actions>
          {showMic && (
            <MicButton
              type="button"
              variant={speech.listening ? 'primary' : 'ghost'}
              size="sm"
              aria-label={
                speech.listening ? 'Stop dictation' : 'Start dictation'
              }
              aria-pressed={speech.listening}
              onClick={toggleDictation}
            >
              <MicIcon />
            </MicButton>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Hide
          </Button>
          {askLabel && onAsk && (
            <IconButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={ask}
              disabled={disabled}
              aria-label={askLabel}
              title={askLabel}
            >
              <QuestionIcon />
            </IconButton>
          )}
          {noteLabel && onNote && (
            <IconButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={saveNote}
              disabled={disabled}
              aria-label={noteLabel}
              title={noteLabel}
            >
              <NoteIcon />
            </IconButton>
          )}
          <IconButton
            type="submit"
            variant="primary"
            size="sm"
            disabled={disabled}
            aria-label={submitLabel}
            title={submitLabel}
          >
            <CheckIcon />
          </IconButton>
        </Actions>
      </Panel>
    </Form>
  )
}

export default ResponsePanel

// Style Overrides
const Form = styled.form`
  flex-shrink: 0;
`

const ReplyBubble = styled(Bubble)`
  width: 100%;
  text-align: center;
`

const Input = styled.textarea`
  width: 100%;
  padding: 0.5rem 0.75rem;
  border-radius: ${({ theme }) => theme.radii.md};
  border: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.inputBg};
  color: ${({ theme }) => theme.colors.text};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  font-family: inherit;
  line-height: 1.45;
  resize: vertical;
`

const ReplyError = styled.p`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.sm};
  color: ${({ theme }) => theme.colors.danger};
`

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
`

const Listening = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[2]};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  color: ${({ theme }) => theme.colors.muted};
`

const Dot = styled.span`
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.danger};
  animation: ${pulse} 1.2s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`

const Heard = styled.span`
  font-style: italic;
  color: ${({ theme }) => theme.colors.text};
`

const Notice = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.background};
  border: 1px solid ${({ theme }) => theme.colors.border};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  color: ${({ theme }) => theme.colors.text};
`

const NoticeActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing[2]};
`

const MicButton = styled(IconButton)`
  margin-right: auto;
`

const Actions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing[2]};
`
