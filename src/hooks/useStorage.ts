import { useContext } from 'react'

import { StorageContext } from '../storage/StorageContext'

export const useStorage = () => useContext(StorageContext)
