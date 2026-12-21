import { createContext } from 'react'

import type { AuthUser } from './types'

export interface AuthState {
  /** False when no backend is configured; the UI then offers no sign-in. */
  available: boolean
  user: AuthUser | null
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthState>({
  available: false,
  user: null,
  signIn: async () => {},
  signOut: async () => {},
})
