export interface AuthUser {
  id: string
  email: string
}

// Everything the app needs from a sign-in provider. The UI depends on this,
// never on a particular backend; a backend implements it.
export interface AuthService {
  getUser: () => Promise<AuthUser | null>
  /** Rejects with an Error if the credentials are not accepted. */
  signInWithPassword: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  /** Calls `listener` when the signed-in user changes; returns an unsubscribe. */
  onChange: (listener: (user: AuthUser | null) => void) => () => void
}
