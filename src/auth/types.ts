export interface AuthUser {
  id: string
  email: string
}

// Everything the app needs from a sign-in provider. The UI depends on this,
// never on a particular backend; a backend implements it.
export interface AuthService {
  getUser: () => Promise<AuthUser | null>
  /** Emails a one-time sign-in link; rejects with an Error if it cannot. */
  signInWithEmail: (email: string) => Promise<void>
  signOut: () => Promise<void>
  /** Calls `listener` when the signed-in user changes; returns an unsubscribe. */
  onChange: (listener: (user: AuthUser | null) => void) => () => void
}
