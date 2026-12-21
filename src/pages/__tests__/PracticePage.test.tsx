import {
  act,
  render,
  screen,
  waitFor,
  waitForElementToBeRemoved,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from 'styled-components'

import PracticePage from '../PracticePage'

import { theme } from '../../styles/theme'
import { DICTATION_NOTICE_KEY } from '../../hooks/useSpeechRecognition'
import { ATTEMPT_LOG_KEY } from '../../types/attempt'
import { NOTE_LOG_KEY } from '../../types/note'
import { STORAGE_KEY } from '../../types/deck'

const seedDeck = () => {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 1,
      collections: [{ id: 'col-1', name: 'Default' }],
      decks: [
        {
          id: 'deck-1',
          title: 'Capitals',
          description: '',
          collectionId: 'col-1',
          cards: [
            {
              id: 'card-1',
              front: 'Capital of France?',
              back: 'Paris',
              frontPlain: 'Capital of France?',
              backPlain: 'Paris',
            },
          ],
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    }),
  )
}

const seedExtraCards = (count: number) => {
  const store = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
  for (let n = 2; n < 2 + count; n += 1) {
    store.decks[0].cards.push({
      id: `card-${n}`,
      front: `Question ${n}?`,
      back: `Answer ${n}`,
      frontPlain: `Question ${n}?`,
      backPlain: `Answer ${n}`,
    })
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

const seedTwoCardDeck = () => seedExtraCards(1)

const markCurrent = async (name: 'Mark correct' | 'Mark incorrect') => {
  await flipCard()
  await userEvent.click(screen.getByRole('button', { name }))
}

const renderPractice = async () => {
  const view = render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/practice/deck-1']}>
        <Routes>
          <Route path="/practice/:deckId" element={<PracticePage />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
  await waitForElementToBeRemoved(() => screen.queryByText('Loading…'))
  return view
}

const seedAttempts = (attempts: object[]) =>
  localStorage.setItem(ATTEMPT_LOG_KEY, JSON.stringify(attempts))

const savedAttempt = (
  cardId: string,
  verdict: 'pass' | 'fail',
  at = '2026-01-02T00:00:00.000Z',
  deckId = 'deck-1',
) => ({ deckId, cardId, at, verdict, source: 'manual' })

const readLog = () =>
  JSON.parse(localStorage.getItem(ATTEMPT_LOG_KEY) ?? '[]') as unknown[]

const mockModelReply = (content: string) =>
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  )

const flipCard = () =>
  userEvent.click(screen.getByRole('button', { name: 'Flip' }))

// The response panel is visible by default; reopen it only if hidden.
const openResponsePanel = async () => {
  if (screen.queryByLabelText('Your answer')) return
  await userEvent.click(
    screen.getByRole('button', { name: 'Check my answer with the agent' }),
  )
}

const askAgent = async (answer: string) => {
  await openResponsePanel()
  await userEvent.type(screen.getByLabelText('Your answer'), answer)
  await userEvent.click(screen.getByRole('button', { name: 'Check' }))
}

class FakeRecognition {
  static instances: FakeRecognition[] = []
  started = false
  onresult: ((event: unknown) => void) | null = null
  onerror: ((event: unknown) => void) | null = null
  onend: (() => void) | null = null

  constructor() {
    FakeRecognition.instances.push(this)
  }

  start() {
    this.started = true
  }

  stop() {
    this.started = false
    this.onend?.()
  }

  hear(transcript: string) {
    this.emit(transcript, true)
  }

  hearInterim(transcript: string) {
    this.emit(transcript, false)
  }

  private emit(transcript: string, isFinal: boolean) {
    const result = Object.assign([{ transcript }], { isFinal })
    act(() => this.onresult?.({ resultIndex: 0, results: [result] }))
  }

  fail(error: string) {
    act(() => this.onerror?.({ error }))
  }
}

const installRecognition = ({ accepted = true } = {}) => {
  if (accepted) localStorage.setItem(DICTATION_NOTICE_KEY, 'true')
  FakeRecognition.instances = []
  vi.stubGlobal('webkitSpeechRecognition', FakeRecognition)
}

describe('PracticePage grading', () => {
  beforeEach(seedDeck)
  afterEach(() => vi.unstubAllGlobals())

  it('logs a pass when a card is marked correct', async () => {
    await renderPractice()
    await flipCard()
    await userEvent.click(screen.getByRole('button', { name: 'Mark correct' }))

    expect(readLog()).toMatchObject([
      { deckId: 'deck-1', cardId: 'card-1', verdict: 'pass' },
    ])
  })

  it('logs a fail when a card is marked incorrect', async () => {
    await renderPractice()
    await flipCard()
    await userEvent.click(
      screen.getByRole('button', { name: 'Mark incorrect' }),
    )

    expect(readLog()).toMatchObject([
      { deckId: 'deck-1', cardId: 'card-1', verdict: 'fail' },
    ])
  })

  it('replaces the mark buttons with a status once a card is marked correct', async () => {
    await renderPractice()
    await flipCard()
    await userEvent.click(screen.getByRole('button', { name: 'Mark correct' }))

    expect(screen.getByText('Marked correct')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Mark correct' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Mark incorrect' }),
    ).not.toBeInTheDocument()
  })

  it('brings the mark buttons back on Change and updates the status when re-marked', async () => {
    await renderPractice()
    await flipCard()
    await userEvent.click(screen.getByRole('button', { name: 'Mark correct' }))
    await userEvent.click(screen.getByRole('button', { name: 'Change' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Mark incorrect' }),
    )

    expect(screen.getByText('Marked incorrect')).toBeInTheDocument()
    expect(screen.queryByText('Marked correct')).not.toBeInTheDocument()
  })

  it('keeps a marked status per card when moving between cards', async () => {
    seedTwoCardDeck()
    await renderPractice()
    await flipCard()
    await userEvent.click(screen.getByRole('button', { name: 'Mark correct' }))
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await flipCard()

    expect(
      screen.getByRole('button', { name: 'Mark correct' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Marked correct')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
    await flipCard()

    expect(screen.getByText('Marked correct')).toBeInTheDocument()
  })

  it('shows accuracy only once cards are marked, as correct over practiced', async () => {
    seedExtraCards(3)
    await renderPractice()

    expect(screen.queryByText(/correct/)).not.toBeInTheDocument()

    await markCurrent('Mark correct')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await markCurrent('Mark correct')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await markCurrent('Mark incorrect')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await markCurrent('Mark incorrect')

    expect(screen.getByText('50% correct')).toBeInTheDocument()
  })

  it('updates the accuracy when a mark is changed', async () => {
    await renderPractice()
    await markCurrent('Mark correct')
    expect(screen.getByText('100% correct')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Change' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Mark incorrect' }),
    )

    expect(screen.getByText('0% correct')).toBeInTheDocument()
  })

  it('shows saved accuracy and the saved status of a card when practice opens', async () => {
    seedAttempts([savedAttempt('card-1', 'pass')])
    await renderPractice()

    expect(screen.getByText('100% correct')).toBeInTheDocument()

    await flipCard()

    expect(screen.getByText('Marked correct')).toBeInTheDocument()
  })

  it('counts the latest saved attempt when a card has several', async () => {
    seedAttempts([
      savedAttempt('card-1', 'pass', '2026-01-03T00:00:00.000Z'),
      savedAttempt('card-1', 'fail', '2026-01-02T00:00:00.000Z'),
    ])
    await renderPractice()

    expect(screen.getByText('100% correct')).toBeInTheDocument()
  })

  it('ignores saved attempts that belong to other decks', async () => {
    seedAttempts([savedAttempt('card-1', 'pass', undefined, 'deck-2')])
    await renderPractice()

    expect(screen.queryByText(/correct/)).not.toBeInTheDocument()
  })

  it('keeps saved results and accuracy after Shuffle & restart', async () => {
    seedAttempts([savedAttempt('card-1', 'pass')])
    await renderPractice()
    await userEvent.click(
      screen.getByRole('button', { name: 'Shuffle & restart' }),
    )

    expect(screen.getByText('100% correct')).toBeInTheDocument()
  })

  it('shows how many cards are completed with the accuracy next to it', async () => {
    seedExtraCards(3)
    seedAttempts([
      savedAttempt('card-1', 'pass'),
      savedAttempt('card-2', 'fail'),
      savedAttempt('card-3', 'pass'),
    ])
    await renderPractice()

    expect(screen.getByText('3 of 4 completed')).toBeInTheDocument()
    expect(screen.getByText('67% correct')).toBeInTheDocument()
    expect(screen.queryByText(/left/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Card \d+ of/)).not.toBeInTheDocument()
  })

  it('raises the completed count when a card is marked but not when its mark is changed', async () => {
    seedExtraCards(3)
    await renderPractice()

    expect(screen.getByText('0 of 4 completed')).toBeInTheDocument()

    await markCurrent('Mark correct')
    expect(screen.getByText('1 of 4 completed')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Change' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Mark incorrect' }),
    )
    expect(screen.getByText('1 of 4 completed')).toBeInTheDocument()
  })

  it('updates the result when the same card is re-marked', async () => {
    await renderPractice()
    await flipCard()
    await userEvent.click(screen.getByRole('button', { name: 'Mark correct' }))
    await userEvent.click(screen.getByRole('button', { name: 'Change' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Mark incorrect' }),
    )

    expect(readLog()).toMatchObject([{ cardId: 'card-1', verdict: 'fail' }])
  })

  it('leaves the deck unchanged when an answer is graded', async () => {
    mockModelReply('{"pass": true, "feedback": "Yes."}')
    const before = localStorage.getItem(STORAGE_KEY)
    await renderPractice()
    await askAgent('Paris')
    await screen.findByText('Correct')

    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })

  it('shows the agent verdict and feedback after submitting an answer', async () => {
    mockModelReply('{"pass": true, "feedback": "Paris is right."}')
    await renderPractice()
    await askAgent('It is Paris')

    expect(await screen.findByText('Correct')).toBeInTheDocument()
    expect(screen.getByText('Paris is right.')).toBeInTheDocument()
  })

  it('logs an agent verdict as coming from the agent', async () => {
    mockModelReply('{"pass": false, "feedback": "That is Lyon."}')
    await renderPractice()
    await askAgent('Lyon')
    await screen.findByText('Incorrect')

    expect(readLog()).toMatchObject([
      { deckId: 'deck-1', cardId: 'card-1', verdict: 'fail', source: 'agent' },
    ])
  })

  it('shows an error and logs nothing when the agent call fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    await renderPractice()
    await askAgent('Paris')

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(readLog()).toEqual([])
  })

  it('lets a manual mark override an agent verdict and logs it as manual', async () => {
    mockModelReply('{"pass": false, "feedback": "Not quite."}')
    await renderPractice()
    await askAgent('Parris')
    await screen.findByText('Incorrect')
    await userEvent.click(screen.getByRole('button', { name: 'Change' }))
    await userEvent.click(screen.getByRole('button', { name: 'Mark correct' }))

    expect(readLog()).toMatchObject([
      { cardId: 'card-1', verdict: 'pass', source: 'manual' },
    ])
  })

  it('answers a question in the modal without flipping or logging', async () => {
    mockModelReply("Think about the country's largest river city.")
    await renderPractice()
    await openResponsePanel()
    await userEvent.type(screen.getByLabelText('Your answer'), 'Any hint?')
    await userEvent.click(
      screen.getByRole('button', { name: 'Ask a question' }),
    )

    expect(await screen.findByText(/largest river city/)).toBeInTheDocument()
    expect(screen.queryByText('Agent check')).toBeNull()
    expect(readLog()).toEqual([])
  })

  it('sends the card back to the model as context when asking a question', async () => {
    mockModelReply('A hint.')
    await renderPractice()
    await openResponsePanel()
    await userEvent.type(screen.getByLabelText('Your answer'), 'Any hint?')
    await userEvent.click(
      screen.getByRole('button', { name: 'Ask a question' }),
    )
    await screen.findByText('A hint.')

    const sent = vi.mocked(fetch).mock.calls[0][1]?.body as string
    expect(sent).toContain('Capital of France?')
    expect(sent).toContain('Paris')
    expect(sent).toMatch(/never|do not reveal/i)
  })

  it('shows how many cards were marked at the end of a session', async () => {
    await renderPractice()
    await flipCard()
    await userEvent.click(screen.getByRole('button', { name: 'Mark correct' }))
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }))

    expect(screen.getByText('Session complete')).toBeInTheDocument()
    expect(screen.getByText('1 correct')).toBeInTheDocument()
    expect(screen.getByText('0 incorrect')).toBeInTheDocument()
    expect(screen.getByText('0 unmarked')).toBeInTheDocument()
  })

  it('hides the mic when the browser has no speech recognition', async () => {
    mockModelReply('{"pass": true, "feedback": "Yes."}')
    await renderPractice()
    await openResponsePanel()

    expect(screen.queryByRole('button', { name: /dictat/i })).toBeNull()
    await userEvent.type(screen.getByLabelText('Your answer'), 'Paris')
    expect(screen.getByLabelText('Your answer')).toHaveValue('Paris')
  })

  it('puts a dictated transcript in the answer box without submitting it', async () => {
    installRecognition()
    mockModelReply('{"pass": true, "feedback": "Yes."}')
    await renderPractice()
    await openResponsePanel()
    await userEvent.click(
      screen.getByRole('button', { name: 'Start dictation' }),
    )
    FakeRecognition.instances[0].hear('the capital is Paris')

    const box = screen.getByLabelText('Your answer')
    expect(box).toHaveValue('the capital is Paris')
    expect(fetch).not.toHaveBeenCalled()

    await userEvent.type(box, ' I think')
    expect(box).toHaveValue('the capital is Paris I think')
  })

  it('asks before the first dictation and remembers the answer', async () => {
    installRecognition({ accepted: false })
    const { unmount } = await renderPractice()
    await openResponsePanel()
    await userEvent.click(
      screen.getByRole('button', { name: 'Start dictation' }),
    )

    expect(screen.getByText(/may leave your device/i)).toBeInTheDocument()
    expect(FakeRecognition.instances).toHaveLength(0)

    await userEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(FakeRecognition.instances[0].started).toBe(true)

    unmount()
    await renderPractice()
    await openResponsePanel()
    await userEvent.click(
      screen.getByRole('button', { name: 'Start dictation' }),
    )

    expect(screen.queryByText(/may leave your device/i)).toBeNull()
    expect(FakeRecognition.instances[1].started).toBe(true)
  })

  it('shows an error when dictation fails and keeps the box usable', async () => {
    installRecognition()
    await renderPractice()
    await openResponsePanel()
    await userEvent.click(
      screen.getByRole('button', { name: 'Start dictation' }),
    )
    FakeRecognition.instances[0].fail('not-allowed')

    expect(await screen.findByRole('alert')).toHaveTextContent(/microphone/i)
    await userEvent.type(screen.getByLabelText('Your answer'), 'Paris')
    expect(screen.getByLabelText('Your answer')).toHaveValue('Paris')
  })

  it('shows when dictation is listening and lets you stop it', async () => {
    installRecognition()
    await renderPractice()
    await openResponsePanel()
    expect(screen.queryByText('Listening…')).toBeNull()

    await userEvent.click(
      screen.getByRole('button', { name: 'Start dictation' }),
    )
    expect(screen.getByText('Listening…')).toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: 'Stop dictation' }),
    )
    expect(FakeRecognition.instances[0].started).toBe(false)
    expect(screen.queryByText('Listening…')).toBeNull()
  })

  it('shows words as they are heard and only adds finished ones to the box', async () => {
    installRecognition()
    await renderPractice()
    await openResponsePanel()
    await userEvent.click(
      screen.getByRole('button', { name: 'Start dictation' }),
    )

    FakeRecognition.instances[0].hearInterim('the capital')
    expect(screen.getByText('the capital')).toBeInTheDocument()
    expect(screen.getByLabelText('Your answer')).toHaveValue('')

    FakeRecognition.instances[0].hear('the capital is Paris')
    expect(screen.getByLabelText('Your answer')).toHaveValue(
      'the capital is Paris',
    )
    expect(screen.queryByText('the capital')).toBeNull()
  })

  it('keeps the keyboard hint dismissed once it has been dismissed', async () => {
    const { unmount } = await renderPractice()
    expect(screen.getByText(/Space \/ Enter flips/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss hint' }))
    expect(screen.queryByText(/Space \/ Enter flips/)).toBeNull()

    unmount()
    await renderPractice()
    expect(screen.queryByText(/Space \/ Enter flips/)).toBeNull()
  })
})

const readNotes = () =>
  JSON.parse(localStorage.getItem(NOTE_LOG_KEY) ?? '[]') as unknown[]

const savedNote = (
  id: string,
  cardId: string,
  status: 'open' | 'done',
  deckId = 'deck-1',
) => ({
  id,
  deckId,
  cardId,
  at: '2026-01-02T00:00:00.000Z',
  text: `Note ${id}`,
  status,
})

const saveNote = async (text: string) => {
  await openResponsePanel()
  await userEvent.type(screen.getByLabelText('Your answer'), text)
  await userEvent.click(screen.getByRole('button', { name: 'Save as note' }))
}

describe('PracticePage notes', () => {
  beforeEach(seedDeck)

  it('stores a saved note in the notes log against the current card', async () => {
    await renderPractice()
    await saveNote('Add an example')

    expect(readNotes()).toMatchObject([
      {
        deckId: 'deck-1',
        cardId: 'card-1',
        text: 'Add an example',
        status: 'open',
      },
    ])
  })

  it('confirms a saved note, then closes the callout', async () => {
    await renderPractice()
    await saveNote('Add an example')

    expect(await screen.findByText('Note saved')).toBeInTheDocument()
    await waitFor(
      () => expect(screen.queryByLabelText('Your answer')).toBeNull(),
      { timeout: 2500 },
    )
  })

  it('counts only the open notes of this deck on the card', async () => {
    localStorage.setItem(
      NOTE_LOG_KEY,
      JSON.stringify([
        savedNote('n1', 'card-1', 'open'),
        savedNote('n2', 'card-1', 'open'),
        savedNote('n3', 'card-1', 'done'),
        savedNote('n4', 'card-1', 'open', 'deck-2'),
      ]),
    )
    await renderPractice()

    expect(screen.getByTitle('2 open notes on this card')).toHaveTextContent(
      '2',
    )
  })

  it('leaves the deck store untouched when a note is saved', async () => {
    const before = localStorage.getItem(STORAGE_KEY)
    await renderPractice()
    await saveNote('Add an example')

    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })
})
