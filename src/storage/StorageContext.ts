import { createContext } from 'react'

import { createLocalStorageAdapter } from './localStorageAdapter'
import type { AppStorage } from './types'

// Browser storage is the default, so the app needs no provider unless it
// wants a different backend.
export const StorageContext = createContext<AppStorage>(
  createLocalStorageAdapter(),
)
