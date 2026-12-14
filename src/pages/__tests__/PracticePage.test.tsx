import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from 'styled-components'

import PracticePage from '../PracticePage'

import { theme } from '../../styles/theme'
import { DICTATION_NOTICE_KEY } from '../../hooks/useSpeechRecognition'
import { ATTEMPT_LOG_KEY } from '../../types/attempt'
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

const renderPractice = () =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/practice/deck-1']}>
        <Routes>
          <Route path="/practice/:deckId" element={<PracticePage />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )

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

const openCallout = () =>
  userEvent.click(
    screen.getByRole('button', { name: 'Check my answer with the agent' }),
  )

const askAgent = async (answer: string) => {
  await openCallout()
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

  // TODO: re-enable once manual marking is restored (see PracticePage)
  it.skip('logs a pass when a card is marked correct', async () => {
    renderPractice()
    await flipCard()
    await userEvent.click(screen.getByRole('button', { name: 'Mark correct' }))

    expect(readLog()).toMatchObject([
      { deckId: 'deck-1', cardId: 'card-1', verdict: 'pass' },
    ])
  })

  // TODO: re-enable once manual marking is restored (see PracticePage)
  it.skip('logs a fail when a card is marked incorrect', async () => {
    renderPractice()
    await flipCard()
    await userEvent.click(
      screen.getByRole('button', { name: 'Mark incorrect' }),
    )

    expect(readLog()).toMatchObject([
      { deckId: 'deck-1', cardId: 'card-1', verdict: 'fail' },
    ])
  })

  // TODO: re-enable once manual marking is restored (see PracticePage)
  it.skip('updates the result when the same card is re-marked', async () => {
    renderPractice()
    await flipCard()
    await userEvent.click(screen.getByRole('button', { name: 'Mark correct' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Mark incorrect' }),
    )

    expect(readLog()).toMatchObject([{ cardId: 'card-1', verdict: 'fail' }])
  })

  it('leaves the deck unchanged when an answer is graded', async () => {
    mockModelReply('{"pass": true, "feedback": "Yes."}')
    const before = localStorage.getItem(STORAGE_KEY)
    renderPractice()
    await askAgent('Paris')
    await screen.findByText('Correct')

    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })

  it('shows the agent verdict and feedback after submitting an answer', async () => {
    mockModelReply('{"pass": true, "feedback": "Paris is right."}')
    renderPractice()
    await askAgent('It is Paris')

    expect(await screen.findByText('Correct')).toBeInTheDocument()
    expect(screen.getByText('Paris is right.')).toBeInTheDocument()
  })

  it('logs an agent verdict as coming from the agent', async () => {
    mockModelReply('{"pass": false, "feedback": "That is Lyon."}')
    renderPractice()
    await askAgent('Lyon')
    await screen.findByText('Incorrect')

    expect(readLog()).toMatchObject([
      { deckId: 'deck-1', cardId: 'card-1', verdict: 'fail', source: 'agent' },
    ])
  })

  it('shows an error and logs nothing when the agent call fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    renderPractice()
    await askAgent('Paris')

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(readLog()).toEqual([])
  })

  // TODO: re-enable once manual marking is restored (see PracticePage)
  it.skip('lets a manual mark override an agent verdict and logs it as manual', async () => {
    mockModelReply('{"pass": false, "feedback": "Not quite."}')
    renderPractice()
    await askAgent('Parris')
    await screen.findByText('Incorrect')
    await userEvent.click(screen.getByRole('button', { name: 'Mark correct' }))

    expect(readLog()).toMatchObject([
      { cardId: 'card-1', verdict: 'pass', source: 'manual' },
    ])
  })

  it('answers a question in the modal without flipping or logging', async () => {
    mockModelReply("Think about the country's largest river city.")
    renderPractice()
    await openCallout()
    await userEvent.type(screen.getByLabelText('Your answer'), 'Any hint?')
    await userEvent.click(
      screen.getByRole('button', { name: 'Ask a question' }),
    )

    expect(await screen.findByText(/largest river city/)).toBeInTheDocument()
    expect(screen.queryByText('Agent check')).toBeNull()
    expect(readLog()).toEqual([])
  })

  it('never sends the card back to the model when asking a question', async () => {
    mockModelReply('A hint.')
    renderPractice()
    await openCallout()
    await userEvent.type(screen.getByLabelText('Your answer'), 'Any hint?')
    await userEvent.click(
      screen.getByRole('button', { name: 'Ask a question' }),
    )
    await screen.findByText('A hint.')

    const sent = vi.mocked(fetch).mock.calls[0][1]?.body as string
    expect(sent).toContain('Capital of France?')
    expect(sent).not.toContain('Paris')
  })

  it('hides the mic when the browser has no speech recognition', async () => {
    mockModelReply('{"pass": true, "feedback": "Yes."}')
    renderPractice()
    await openCallout()

    expect(screen.queryByRole('button', { name: /dictat/i })).toBeNull()
    await userEvent.type(screen.getByLabelText('Your answer'), 'Paris')
    expect(screen.getByLabelText('Your answer')).toHaveValue('Paris')
  })

  it('puts a dictated transcript in the answer box without submitting it', async () => {
    installRecognition()
    mockModelReply('{"pass": true, "feedback": "Yes."}')
    renderPractice()
    await openCallout()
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
    const { unmount } = renderPractice()
    await openCallout()
    await userEvent.click(
      screen.getByRole('button', { name: 'Start dictation' }),
    )

    expect(screen.getByText(/may leave your device/i)).toBeInTheDocument()
    expect(FakeRecognition.instances).toHaveLength(0)

    await userEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(FakeRecognition.instances[0].started).toBe(true)

    unmount()
    renderPractice()
    await openCallout()
    await userEvent.click(
      screen.getByRole('button', { name: 'Start dictation' }),
    )

    expect(screen.queryByText(/may leave your device/i)).toBeNull()
    expect(FakeRecognition.instances[1].started).toBe(true)
  })

  it('shows an error when dictation fails and keeps the box usable', async () => {
    installRecognition()
    renderPractice()
    await openCallout()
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
    renderPractice()
    await openCallout()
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
    renderPractice()
    await openCallout()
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
})
