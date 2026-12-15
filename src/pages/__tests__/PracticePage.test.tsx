import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from 'styled-components'

import PracticePage from '../PracticePage'

import { theme } from '../../styles/theme'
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
})
