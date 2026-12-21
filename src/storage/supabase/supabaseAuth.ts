import type { SupabaseClient, User } from '@supabase/supabase-js'

import type { AuthService, AuthUser } from '../../auth/types'

const toUser = (user: User | null | undefined): AuthUser | null =>
  user ? { id: user.id, email: user.email ?? '' } : null

export const createSupabaseAuth = (client: SupabaseClient): AuthService => ({
  getUser: async () => {
    const { data, error } = await client.auth.getSession()
    if (error) throw error
    return toUser(data.session?.user)
  },
  signInWithPassword: async (email, password) => {
    const { error } = await client.auth.signInWithPassword({ email, password })
    if (error) throw error
  },
  signOut: async () => {
    const { error } = await client.auth.signOut()
    if (error) throw error
  },
  onChange: (listener) => {
    const { data } = client.auth.onAuthStateChange((_event, session) =>
      listener(toUser(session?.user)),
    )
    return () => data.subscription.unsubscribe()
  },
})
