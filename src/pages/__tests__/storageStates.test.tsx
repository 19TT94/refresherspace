import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from 'styled-components'

import CardBuilderPage from '../CardBuilderPage'
import DeckManagerPage from '../DeckManagerPage'
import PracticePage from '../PracticePage'

import { createLocalStorageAdapter } from '../../storage/localStorageAdapter'
import { StorageProvider } from '../../storage/StorageProvider'
import type { AppStorage } from '../../storage/types'
import { theme } from '../../styles/theme'
import { STORAGE_KEY } from '../../types/deck'

const seedDeck = () =>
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

const renderAt = (path: string, storage: AppStorage) =>
  render(
    <ThemeProvider theme={theme}>
      <StorageProvider storage={storage}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/" element={<DeckManagerPage />} />
            <Route path="/decks/:deckId" element={<CardBuilderPage />} />
            <Route path="/decks/:deckId/practice" element={<PracticePage />} />
          </Routes>
        </MemoryRouter>
      </StorageProvider>
    </ThemeProvider>,
  )

describe('storage load and failure states', () => {
  beforeEach(() => {
    seedDeck()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => vi.restoreAllMocks())

  it('shows a loading state on the deck list until the decks arrive', async () => {
    const real = createLocalStorageAdapter()
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    const storage: AppStorage = {
      ...real,
      listDecks: async () => {
        await gate
        return real.listDecks()
      },
    }
    renderAt('/', storage)

    expect(screen.getByText('Loading…')).toBeInTheDocument()
    release()
    expect(await screen.findByText('Capitals')).toBeInTheDocument()
    expect(screen.queryByText('Loading…')).toBeNull()
  })

  it('shows a readable message when the decks cannot be loaded', async () => {
    const storage: AppStorage = {
      ...createLocalStorageAdapter(),
      listDecks: () => Promise.reject(new Error('boom')),
    }
    renderAt('/', storage)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load your decks.',
    )
  })

  it('shows a readable message when a deck cannot be loaded for practice', async () => {
    const storage: AppStorage = {
      ...createLocalStorageAdapter(),
      getDeck: () => Promise.reject(new Error('boom')),
    }
    renderAt('/decks/deck-1/practice', storage)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load this deck.',
    )
  })

  it('shows a readable message when a card edit cannot be saved', async () => {
    const storage: AppStorage = {
      ...createLocalStorageAdapter(),
      saveDeck: () => Promise.reject(new Error('boom')),
    }
    renderAt('/decks/deck-1', storage)

    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
    await userEvent.type(screen.getByLabelText(/front/i), ' extra')

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Could not save your changes.',
      ),
    )
  })
})
