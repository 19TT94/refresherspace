import {
  render,
  screen,
  waitForElementToBeRemoved,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from 'styled-components'

import CardBuilderPage from '../CardBuilderPage'

import { theme } from '../../styles/theme'
import { STORAGE_KEY } from '../../types/deck'
import { NOTE_LOG_KEY } from '../../types/note'

const card = (n: number) => ({
  id: `card-${n}`,
  front: `Question ${n}?`,
  back: `Answer ${n}`,
  frontPlain: `Question ${n}?`,
  backPlain: `Answer ${n}`,
})

const seedDeck = (cardCount: number) =>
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
          cards: Array.from({ length: cardCount }, (_, i) => card(i + 1)),
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    }),
  )

const note = (
  id: string,
  cardId: string,
  status: 'open' | 'done' = 'open',
) => ({
  id,
  deckId: 'deck-1',
  cardId,
  at: '2026-01-02T00:00:00.000Z',
  text: `Note ${id}`,
  status,
})

const seedNotes = (notes: object[]) =>
  localStorage.setItem(NOTE_LOG_KEY, JSON.stringify(notes))

const readNotes = () =>
  JSON.parse(localStorage.getItem(NOTE_LOG_KEY) ?? '[]') as {
    id: string
    status: string
  }[]

const renderBuilder = async () => {
  const view = render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/decks/deck-1']}>
        <Routes>
          <Route path="/decks/:deckId" element={<CardBuilderPage />} />
          <Route path="/" element={<p>Deck list</p>} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
  await waitForElementToBeRemoved(() => screen.queryByText('Loading…'))
  return view
}

describe('CardBuilderPage notes', () => {
  it('shows the open-notes badge and lists the notes on a card that has them', async () => {
    seedDeck(2)
    seedNotes([
      note('n1', 'card-1'),
      note('n2', 'card-1'),
      note('n3', 'card-2'),
    ])
    await renderBuilder()

    expect(screen.getByText('2 open notes')).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Study notes' })
    expect(within(list).getByText('Note n1')).toBeInTheDocument()
    expect(within(list).getByText('Note n2')).toBeInTheDocument()
    expect(within(list).queryByText('Note n3')).toBeNull()
  })

  it('drops a note from the open count on Done and keeps it in the log as done', async () => {
    seedDeck(1)
    seedNotes([note('n1', 'card-1'), note('n2', 'card-1')])
    await renderBuilder()

    await userEvent.click(screen.getAllByRole('button', { name: 'Done' })[0])
    expect(screen.getByText('1 open note')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByText(/^\d+ open notes?$/)).toBeNull()
    expect(screen.queryByRole('list', { name: 'Study notes' })).toBeNull()
    expect(readNotes()).toMatchObject([
      { id: 'n1', status: 'done' },
      { id: 'n2', status: 'done' },
    ])
  })
  it('limits Previous and Next to cards with open notes when the filter is on', async () => {
    seedDeck(4)
    seedNotes([note('n1', 'card-2'), note('n2', 'card-4')])
    await renderBuilder()

    await userEvent.click(
      screen.getByRole('button', { name: 'With open notes (2)' }),
    )
    expect(screen.getByText('Card 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Card 4')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('limits the card picker to cards with open notes when the filter is on', async () => {
    seedDeck(4)
    seedNotes([note('n1', 'card-2'), note('n2', 'card-4')])
    await renderBuilder()

    await userEvent.click(
      screen.getByRole('button', { name: 'With open notes (2)' }),
    )
    await userEvent.click(screen.getByRole('combobox'))

    const options = screen.getAllByRole('option')
    expect(options).toHaveLength(1)
    expect(options[0]).toHaveTextContent('Card 4')
  })

  it('keeps notes attached to their cards when a deck export is imported', async () => {
    seedDeck(1)
    seedNotes([note('n1', 'card-1')])
    const { container } = await renderBuilder()
    const exported = {
      version: 1,
      deck: {
        id: 'deck-1',
        title: 'Capitals',
        collectionName: 'Default',
        cards: [{ id: 'card-1', front: 'Imported front', back: 'Paris' }],
      },
    }

    await userEvent.upload(
      container.querySelector('input[type="file"]') as HTMLInputElement,
      new File([JSON.stringify(exported)], 'capitals.json', {
        type: 'application/json',
      }),
    )

    expect(await screen.findByText('Imported front')).toBeInTheDocument()
    expect(screen.getByText('1 open note')).toBeInTheDocument()
  })
})
