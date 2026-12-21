import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react'

import { AuthContext, type AuthState } from '../auth/AuthContext'
import type { AuthUser } from '../auth/types'
import { StatusMessage } from '../components/ui'
import type { Backend } from './backend'
import { createLocalStorageAdapter } from './localStorageAdapter'
import { StorageProvider } from './StorageProvider'

// Chooses the storage for the whole app: the signed-in user's account when
// there is one, browser storage otherwise (and always when no backend is
// configured). The tree remounts when the user changes, so every page loads
// again from the right place.
export const BackendProvider = ({
  backend,
  children,
}: {
  backend?: Backend
  children: ReactNode
}) => {
  // undefined: still finding out who is signed in.
  const [user, setUser] = useState<AuthUser | null | undefined>(
    backend ? undefined : null,
  )
  const local = useMemo(() => createLocalStorageAdapter(), [])

  useEffect(() => {
    if (!backend) return
    let current = true
    const change = (next: AuthUser | null) =>
      setUser((previous) =>
        previous !== undefined && previous?.id === next?.id ? previous : next,
      )

    backend.auth.getUser().then(
      (found) => current && change(found),
      (error: unknown) => {
        console.error(error)
        if (current) change(null)
      },
    )
    const unsubscribe = backend.auth.onChange(change)
    return () => {
      current = false
      unsubscribe()
    }
  }, [backend])

  const storage = useMemo(
    () => (backend && user ? backend.createStorage(user) : local),
    [backend, user, local],
  )

  const auth = useMemo<AuthState>(
    () => ({
      available: Boolean(backend),
      user: user ?? null,
      signIn: async (email, password) =>
        backend?.auth.signInWithPassword(email, password),
      signOut: async () => backend?.auth.signOut(),
    }),
    [backend, user],
  )

  if (user === undefined) return <StatusMessage>Loading…</StatusMessage>

  return (
    <AuthContext.Provider value={auth}>
      <StorageProvider storage={storage}>
        <Fragment key={user?.id ?? 'local'}>{children}</Fragment>
      </StorageProvider>
    </AuthContext.Provider>
  )
}
