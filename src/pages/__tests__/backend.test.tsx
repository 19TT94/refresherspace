import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from 'styled-components'

import CardBuilderPage from '../CardBuilderPage'
import DeckManagerPage from '../DeckManagerPage'

import type { AuthService, AuthUser } from '../../auth/types'
import type { Backend } from '../../storage/backend'
import { BackendProvider } from '../../storage/BackendProvider'
import { createSupabaseAdapter } from '../../storage/supabase/supabaseAdapter'
import { createFakeSupabase } from '../../storage/__tests__/fakeSupabase'
import { theme } from '../../styles/theme'
import { STORAGE_KEY } from '../../types/deck'

const user: AuthUser = { id: 'user-1', email: 'me@example.com' }

const deckRow = (title: string) => ({
  user_id: user.id,
  id: `deck-${title}`,
  collection_id: 'col-1',
  title,
  description: '',
  cards: [],
  updated_at: '2026-01-01T00:00:00.000Z',
})

const seedLocalDeck = (title: string) =>
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 1,
      collections: [{ id: 'col-1', name: 'Default' }],
      decks: [
        {
          id: 'local-1',
          title,
          description: '',
          collectionId: 'col-1',
          cards: [],
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    }),
  )

const setup = (initialUser: AuthUser | null) => {
  const fake = createFakeSupabase(user.id)
  fake.tables.collections.push({
    user_id: user.id,
    id: 'col-1',
    name: 'Default',
  })
  let current = initialUser
  const listeners = new Set<(next: AuthUser | null) => void>()
  const change = (next: AuthUser | null) => {
    current = next
    listeners.forEach((listener) => listener(next))
  }
  const auth: AuthService = {
    getUser: async () => current,
    signInWithPassword: vi.fn(async () => {}),
    signOut: vi.fn(async () => change(null)),
    onChange: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  const backend: Backend = {
    auth,
    createStorage: (signedIn) =>
      createSupabaseAdapter(fake.client, signedIn.id),
  }
  return { fake, auth, backend }
}

const renderApp = (backend: Backend | undefined) =>
  render(
    <ThemeProvider theme={theme}>
      <BackendProvider backend={backend}>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<DeckManagerPage />} />
            <Route path="/decks/:deckId" element={<CardBuilderPage />} />
          </Routes>
        </MemoryRouter>
      </BackendProvider>
    </ThemeProvider>,
  )

const createDeck = async (title: string) => {
  await userEvent.type(
    await screen.findByPlaceholderText(/spanish verbs/i),
    title,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Create deck' }))
}

describe('signing in switches the storage backend', () => {
  it('uses local storage while signed out', async () => {
    seedLocalDeck('Local deck')
    const { fake, backend } = setup(null)
    renderApp(backend)

    expect(await screen.findByText('Local deck')).toBeInTheDocument()
    await createDeck('Saved here')

    await waitFor(() =>
      expect(localStorage.getItem(STORAGE_KEY)).toContain('Saved here'),
    )
    expect(fake.tables.decks).toHaveLength(0)
  })

  it('shows and saves the account decks while signed in', async () => {
    seedLocalDeck('Local deck')
    const { fake, backend } = setup(user)
    fake.tables.decks.push(deckRow('Account deck'))
    renderApp(backend)

    expect(await screen.findByText('Account deck')).toBeInTheDocument()
    expect(screen.queryByText('Local deck')).toBeNull()

    await createDeck('Saved remotely')
    await waitFor(() => expect(fake.tables.decks).toHaveLength(2))
    expect(localStorage.getItem(STORAGE_KEY)).not.toContain('Saved remotely')
  })

  it('returns to local storage after signing out', async () => {
    seedLocalDeck('Local deck')
    const { fake, backend } = setup(user)
    fake.tables.decks.push(deckRow('Account deck'))
    renderApp(backend)

    await screen.findByText('Account deck')
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(await screen.findByText('Local deck')).toBeInTheDocument()
    expect(screen.queryByText('Account deck')).toBeNull()
  })
})

describe('sign-in form', () => {
  it('signs in with the entered email and password', async () => {
    const { auth, backend } = setup(null)
    renderApp(backend)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Sign in' }),
    )
    await userEvent.type(screen.getByLabelText('Email'), 'me@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(auth.signInWithPassword).toHaveBeenCalledWith(
      'me@example.com',
      'correct horse',
    )
  })

  it('shows a readable message when the credentials are rejected', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { auth, backend } = setup(null)
    vi.mocked(auth.signInWithPassword).mockRejectedValue(
      new Error('Invalid login credentials'),
    )
    renderApp(backend)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Sign in' }),
    )
    await userEvent.type(screen.getByLabelText('Email'), 'me@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not sign in. Check your email and password.',
    )
  })

  it('offers no sign-in when no backend is configured', async () => {
    seedLocalDeck('Local deck')
    renderApp(undefined)

    expect(await screen.findByText('Local deck')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull()
  })
})
