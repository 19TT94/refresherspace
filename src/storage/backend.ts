import type { AuthService, AuthUser } from '../auth/types'
import type { AppStorage } from './types'

// A hosted backend: how to sign in, and the storage for a signed-in user.
export interface Backend {
  auth: AuthService
  createStorage: (user: AuthUser) => AppStorage
}
