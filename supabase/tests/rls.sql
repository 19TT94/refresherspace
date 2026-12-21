-- Row-level security checks for the initial schema.
-- Run against a database that has the migration applied (see README). Everything
-- happens in one transaction that is rolled back, and any failed check raises.
begin;

insert into auth.users (id, instance_id, aud, role)
values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');

create function public.expect_error(sql text, label text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'FAILED: % was allowed', label;
exception when others then
  if sqlerrm like 'FAILED:%' then raise; end if;
end $$;

grant execute on function public.expect_error(text, text) to authenticated, anon;

-- User A creates a collection, a deck, an attempt and a note; user_id fills in on its own.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
insert into public.collections (id, name) values ('c1', 'Default');
insert into public.decks (id, collection_id, title) values ('d1', 'c1', 'Capitals');
insert into public.attempts (deck_id, card_id, at, verdict, source) values ('d1', 'k1', now(), 'pass', 'manual');
insert into public.notes (id, deck_id, card_id, at, text) values ('n1', 'd1', 'k1', now(), 'split front and back');

do $$ begin
  if (select count(*) from public.decks) <> 1 then raise exception 'FAILED: user A cannot read their own deck'; end if;
  if (select user_id from public.decks where id = 'd1') <> '00000000-0000-0000-0000-0000000000a1' then
    raise exception 'FAILED: user_id did not default to the signed-in user';
  end if;
end $$;

-- User B sees none of it, cannot change it, and cannot write rows as user A or onto A's deck.
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
do $$ begin
  if (select count(*) from public.collections) + (select count(*) from public.decks)
     + (select count(*) from public.attempts) + (select count(*) from public.notes) <> 0 then
    raise exception 'FAILED: user B can read user A rows';
  end if;
end $$;

update public.decks set title = 'hijacked' where id = 'd1';
delete from public.notes where id = 'n1';
select public.expect_error($$insert into public.decks (user_id, id, collection_id, title) values ('00000000-0000-0000-0000-0000000000a1', 'd9', 'c1', 'x')$$, 'inserting a row as another user');
select public.expect_error($$insert into public.attempts (deck_id, card_id, at, verdict, source) values ('d1', 'k1', now(), 'fail', 'manual')$$, 'attaching an attempt to another user''s deck');
select public.expect_error($$insert into public.attempts (deck_id, card_id, at, verdict, source) values ('d1', 'k1', now(), 'maybe', 'manual')$$, 'an invalid verdict');

-- The same imported deck id is fine for a different user.
insert into public.collections (id, name) values ('c1', 'Default');
insert into public.decks (id, collection_id, title) values ('d1', 'c1', 'Capitals (B)');

-- A signed-out request reaches nothing.
reset role;
set local role anon;
select public.expect_error($$select * from public.decks$$, 'signed-out read');
select public.expect_error($$insert into public.notes (id, deck_id, card_id, at, text) values ('n2', 'd1', 'k1', now(), 'x')$$, 'signed-out write');

-- Back as A: nothing of A's changed, and B's deck is invisible.
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ begin
  if (select title from public.decks where id = 'd1') <> 'Capitals' then raise exception 'FAILED: user B changed user A deck'; end if;
  if (select count(*) from public.notes) <> 1 then raise exception 'FAILED: user B deleted user A note'; end if;
  if (select count(*) from public.decks) <> 1 then raise exception 'FAILED: user A can see user B deck'; end if;
end $$;

rollback;
\echo 'RLS checks passed'
