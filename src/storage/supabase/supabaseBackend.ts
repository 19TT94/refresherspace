import { createClient } from '@supabase/supabase-js'

import type { Backend } from '../backend'
import { createSupabaseAdapter } from './supabaseAdapter'
import { createSupabaseAuth } from './supabaseAuth'

/** The Supabase backend, or undefined when its keys are not set. */
export const createSupabaseBackend = (): Backend | undefined => {
  const url = import.meta.env.VITE_SUPABASE_URL
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!url || !anonKey) return undefined

  const client = createClient(url, anonKey)
  return {
    auth: createSupabaseAuth(client),
    createStorage: (user) => createSupabaseAdapter(client, user.id),
  }
}
