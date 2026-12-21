import type { ReactNode } from 'react'

import { StorageContext } from './StorageContext'
import type { AppStorage } from './types'

export const StorageProvider = ({
  storage,
  children,
}: {
  storage: AppStorage
  children: ReactNode
}) => (
  <StorageContext.Provider value={storage}>{children}</StorageContext.Provider>
)
