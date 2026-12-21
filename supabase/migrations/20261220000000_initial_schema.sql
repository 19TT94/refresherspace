-- Hosted storage for RefresherSpace: one set of tables, every row owned by a user.
--
-- Ids are text because the app generates them (UUIDs) and a deck import can
-- carry an id from another source. Primary keys include user_id so two users
-- can hold the same imported deck id, and the composite foreign keys stop a
-- row from pointing at another user's deck or collection.

create table public.collections (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  name text not null,
  primary key (user_id, id),
  unique (user_id, name)
);

create table public.decks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  collection_id text not null,
  title text not null,
  description text not null default '',
  -- The whole card list, matching the coarse saveDeck operation.
  cards jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, collection_id) references public.collections (user_id, id)
);

create table public.attempts (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id bigint generated always as identity primary key,
  deck_id text not null,
  card_id text not null,
  at timestamptz not null,
  verdict text not null check (verdict in ('pass', 'fail')),
  source text not null check (source in ('agent', 'manual')),
  foreign key (user_id, deck_id) references public.decks (user_id, id) on delete cascade
);

create index attempts_latest_idx on public.attempts (user_id, deck_id, card_id, at desc);

create table public.notes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  deck_id text not null,
  card_id text not null,
  at timestamptz not null,
  text text not null,
  status text not null default 'open' check (status in ('open', 'done')),
  primary key (user_id, id),
  foreign key (user_id, deck_id) references public.decks (user_id, id) on delete cascade
);

create index notes_open_idx on public.notes (user_id, deck_id, status);

-- Row-level security: a signed-in user reaches only their own rows, and a
-- signed-out request reaches none.
alter table public.collections enable row level security;
alter table public.decks enable row level security;
alter table public.attempts enable row level security;
alter table public.notes enable row level security;

create policy "own rows" on public.collections
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "own rows" on public.decks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "own rows" on public.attempts
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "own rows" on public.notes
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.collections, public.decks, public.attempts, public.notes from anon;
