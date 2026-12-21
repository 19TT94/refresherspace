-- The initial schema relied on Supabase's default grants, which new projects
-- may not have. Signed-in users need table privileges; row-level security
-- (see the policies in the initial schema) still limits them to their own rows.
grant select, insert, update, delete
  on public.collections, public.decks, public.attempts, public.notes
  to authenticated;
